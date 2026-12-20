import type {
  ChatCompletionChunk,
  ChatCompletionMessageFunctionToolCall,
} from "openai/resources/chat/completions";
import type { CompletionUsage } from "openai/resources/completions";
import { z } from "zod";
import type { ProviderState } from "./transport.ts";

// Assembles an answer from a stream of chunks: text, reasoning, tool calls and the usage of the last chunk

// reasoning in the delta: reasoning_content at DeepSeek, reasoning at OpenRouter; neither is in the SDK types
const ReasoningDeltaSchema = z.object({
  reasoning_content: z.string().nullish().catch(undefined),
  reasoning: z.string().nullish().catch(undefined),
});

const CallExtraSchema = z.object({
  extra_content: z.record(z.string(), z.unknown()).optional().catch(undefined),
});

export interface StreamedMessage {
  content: string;
  /** only reasoning_content: DeepSeek wants it back in the following turns */
  reasoning: string | undefined;
  toolCalls: ChatCompletionMessageFunctionToolCall[];
  usage: CompletionUsage | undefined;
  /** to be sent back with this turn, see `ProviderState` */
  state?: ProviderState | undefined;
}

export interface StreamListener {
  /** the whole text of the answer at this step so far */
  onText?(text: string): void;
  onThinking?(): void;
}

export type CollectedStream = StreamedMessage & {
  /** `extra_content` of the tool calls, by the id of the call */
  callExtras: Map<string, Record<string, unknown>>;
};

export async function collectStream(
  chunks: AsyncIterable<ChatCompletionChunk>,
  listener: StreamListener = {},
): Promise<CollectedStream> {
  let content = "";
  let reasoning: string | undefined;
  let usage: CompletionUsage | undefined;
  const calls = new Map<
    number,
    { id: string; name: string; arguments: string; extra?: Record<string, unknown> }
  >();

  for await (const chunk of chunks) {
    // usage arrives in a separate chunk without choices
    if (chunk.usage) usage = chunk.usage;
    const delta = chunk.choices[0]?.delta;
    if (!delta) continue;
    const thought = ReasoningDeltaSchema.safeParse(delta);
    if (thought.success) {
      const { reasoning_content: replayed, reasoning: shown } = thought.data;
      if (replayed) reasoning = (reasoning ?? "") + replayed;
      if (replayed || shown) listener.onThinking?.();
    }
    if (delta.content) {
      content += delta.content;
      listener.onText?.(content);
    }
    for (const part of delta.tool_calls ?? []) {
      const call = calls.get(part.index) ?? { id: "", name: "", arguments: "" };
      if (part.id) call.id = part.id;
      if (part.function?.name) call.name += part.function.name;
      if (part.function?.arguments) call.arguments += part.function.arguments;
      const { extra_content: extra } = CallExtraSchema.parse(part);
      if (extra) call.extra = extra;
      calls.set(part.index, call);
    }
  }

  const callExtras = new Map<string, Record<string, unknown>>();
  const toolCalls = [...calls.entries()]
    .toSorted(([a], [b]) => a - b)
    .filter(([, call]) => call.name)
    .map(([index, call]): ChatCompletionMessageFunctionToolCall => {
      // some providers send no id, and without it a call cannot be tied to its result
      const id = call.id || `call_${index}`;
      if (call.extra) callExtras.set(id, call.extra);
      return { id, type: "function", function: { name: call.name, arguments: call.arguments } };
    });
  return { content, reasoning, toolCalls, usage, callExtras };
}
