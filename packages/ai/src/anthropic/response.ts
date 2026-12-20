import type Anthropic from "@anthropic-ai/sdk";
import { AppError } from "@mosaic/core";
import { APIConnectionError } from "openai";
import type { CompletionUsage } from "openai/resources/completions";
import { z } from "zod";
import { AiErrors } from "../errors.ts";
import type { StreamedMessage, StreamListener } from "../stream.ts";
import { toolInput } from "./request.ts";

const count = z.number().int().nonnegative().optional().catch(undefined);
const UsageSchema = z.object({
  input_tokens: count,
  output_tokens: count,
  cache_creation_input_tokens: count,
  cache_read_input_tokens: count,
  output_tokens_details: z.object({ thinking_tokens: count }).optional().catch(undefined),
});
type Usage = z.infer<typeof UsageSchema>;

// the closing event repeats the counts it changes, the others stay as the opening one said
function merged(known: Usage | undefined, next: unknown): Usage | undefined {
  const parsed = UsageSchema.safeParse(next);
  if (!parsed.success) return known;
  const fresh = Object.entries(parsed.data).filter(([, value]) => value !== undefined);
  return { ...known, ...Object.fromEntries(fresh) };
}

export function usageOf(usage: Usage | undefined): CompletionUsage | undefined {
  if (usage?.input_tokens === undefined && usage?.output_tokens === undefined) return undefined;
  const written = usage.cache_creation_input_tokens ?? 0;
  const read = usage.cache_read_input_tokens ?? 0;
  // the API counts the cached parts apart from input, the hub counts them within the prompt
  const prompt = (usage.input_tokens ?? 0) + written + read;
  const output = usage.output_tokens ?? 0;
  const counted = {
    prompt_tokens: prompt,
    completion_tokens: output,
    total_tokens: prompt + output,
    prompt_tokens_details: { cached_tokens: read },
    completion_tokens_details: {
      reasoning_tokens: usage.output_tokens_details?.thinking_tokens ?? 0,
    },
    cache_write_tokens: written,
  };
  return counted;
}

interface Draft {
  block: Anthropic.ContentBlockParam;
  /** the arguments of a tool call as they arrive */
  json: string;
}

function startOf(block: Anthropic.ContentBlock): Anthropic.ContentBlockParam | null {
  switch (block.type) {
    case "text":
      return { type: "text", text: block.text };
    case "thinking":
      return { type: "thinking", thinking: block.thinking, signature: block.signature };
    case "redacted_thinking":
      return { type: "redacted_thinking", data: block.data };
    case "tool_use": {
      const { id, name, input, caller } = block;
      return { type: "tool_use", id, name, input, ...(caller && { caller }) };
    }
    // blocks of server tools, which the hub never asks for
    default:
      return null;
  }
}

function grow(draft: Draft, delta: Anthropic.RawContentBlockDelta): void {
  const { block } = draft;
  if (delta.type === "text_delta" && block.type === "text") block.text += delta.text;
  else if (delta.type === "input_json_delta") draft.json += delta.partial_json;
  else if (delta.type === "thinking_delta" && block.type === "thinking")
    block.thinking += delta.thinking;
  else if (delta.type === "signature_delta" && block.type === "thinking")
    block.signature += delta.signature;
}

interface Answer {
  drafts: Draft[];
  stop: Anthropic.RawMessageDeltaEvent["delta"] | undefined;
  usage: Usage | undefined;
}

const textOf = (drafts: Iterable<Draft>): string =>
  [...drafts].map(({ block }) => (block.type === "text" ? block.text : "")).join("");

export async function readAnswer(
  events: AsyncIterable<Anthropic.RawMessageStreamEvent>,
  listener: StreamListener,
): Promise<Answer> {
  const drafts = new Map<number, Draft>();
  let stop: Answer["stop"];
  let usage: Usage | undefined;
  let finished = false;
  const showText = (): void => listener.onText?.(textOf(drafts.values()));
  for await (const event of events) {
    switch (event.type) {
      case "message_start":
        usage = merged(usage, event.message.usage);
        break;
      case "content_block_start": {
        const block = startOf(event.content_block);
        if (!block) break;
        drafts.set(event.index, { block, json: "" });
        if (block.type === "thinking" || block.type === "redacted_thinking")
          listener.onThinking?.();
        else if (block.type === "text" && block.text) showText();
        break;
      }
      case "content_block_delta": {
        const draft = drafts.get(event.index);
        if (!draft) break;
        grow(draft, event.delta);
        if (event.delta.type === "text_delta") showText();
        else if (event.delta.type === "thinking_delta") listener.onThinking?.();
        break;
      }
      case "message_delta":
        stop = event.delta;
        usage = merged(usage, event.usage);
        break;
      case "message_stop":
        finished = true;
        break;
      default:
        break;
    }
  }
  if (!finished) {
    throw new APIConnectionError({ message: "The stream ended before the answer was complete" });
  }
  return { drafts: [...drafts.values()], stop, usage };
}

function refusal(stop: Answer["stop"]): AppError {
  const details = stop?.stop_details;
  const lines = [
    "stop_reason: refusal",
    details?.category ? `category: ${details.category}` : null,
    details?.explanation ?? null,
  ];
  return new AppError(AiErrors.AI_PROVIDER_REFUSED, { detail: lines.filter(Boolean).join("\n") });
}

// unreadable on purpose: the loop then tells the model that its call was cut short
const CUT_ARGUMENTS = '{"truncated';

/** A refusal, or an overflow that left nothing, is a failure although the API answered and counted it */
export function failureOf({ drafts, stop }: Answer): AppError | null {
  const reason = stop?.stop_reason;
  if (reason === "refusal") return refusal(stop);
  const empty = textOf(drafts) === "" && !drafts.some(({ block }) => block.type === "tool_use");
  return reason === "model_context_window_exceeded" && empty
    ? new AppError(AiErrors.AI_CONTEXT_TOO_LONG, { detail: `stop_reason: ${reason}` })
    : null;
}

/** The answer as the agent loop reads it */
export function streamedMessage(answer: Answer, providerId: string): StreamedMessage {
  const { drafts, stop } = answer;
  const reason = stop?.stop_reason;
  const cut = reason === "max_tokens" || reason === "model_context_window_exceeded";
  const content = textOf(drafts);
  const toolCalls: StreamedMessage["toolCalls"] = [];
  const blocks: Anthropic.ContentBlockParam[] = [];
  for (const [index, { block, json }] of drafts.entries()) {
    if (block.type === "text" && block.text === "") continue;
    if (block.type !== "tool_use") {
      blocks.push(block);
      continue;
    }
    const args = json || JSON.stringify(block.input ?? {});
    const truncated = cut && index === drafts.length - 1;
    toolCalls.push({
      id: block.id,
      type: "function",
      function: { name: block.name, arguments: truncated ? CUT_ARGUMENTS : args },
    });
    blocks.push({ ...block, input: truncated ? {} : toolInput(args) });
  }
  return {
    content,
    // thinking is never shown nor offered to others: it stays inside the state of this connection
    reasoning: undefined,
    toolCalls,
    usage: usageOf(answer.usage),
    ...(blocks.length > 0 && { state: { providerId, data: blocks } }),
  };
}
