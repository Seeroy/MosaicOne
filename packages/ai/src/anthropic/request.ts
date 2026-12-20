import type Anthropic from "@anthropic-ai/sdk";
import type {
  ChatCompletionContentPart,
  ChatCompletionMessageFunctionToolCall,
  ChatCompletionMessageToolCall,
  ChatCompletionTool,
} from "openai/resources/chat/completions";
import { z } from "zod";
import type { ChatRequest } from "../gateway.ts";
import type { StatefulMessage } from "../transport.ts";

type Block = Anthropic.ContentBlockParam;

interface Turn {
  role: "user" | "assistant";
  content: Block[];
}

const ObjectSchema = z.record(z.string(), z.unknown());

/** The arguments of a call as the object the API wants; anything unreadable becomes an empty one */
export function toolInput(args: string): Record<string, unknown> {
  try {
    const parsed = ObjectSchema.safeParse(JSON.parse(args || "{}"));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function textBlocks(
  content: string | ReadonlyArray<object> | null | undefined,
): Anthropic.TextBlockParam[] {
  const text =
    typeof content === "string"
      ? content
      : (content ?? [])
          .map((part) => ("text" in part && typeof part.text === "string" ? part.text : ""))
          .join("\n");
  return text.trim() === "" ? [] : [{ type: "text", text }];
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
const DATA_URL = /^data:([^;,]+);base64,(.*)$/s;

function imageBlocks(url: string): Block[] {
  const data = DATA_URL.exec(url);
  if (!data) return [{ type: "image", source: { type: "url", url } }];
  const mediaType = IMAGE_TYPES.find((known) => known === data[1]);
  if (!mediaType) return textBlocks(`[an image of the type ${data[1] ?? "unknown"} was left out]`);
  return [
    { type: "image", source: { type: "base64", media_type: mediaType, data: data[2] ?? "" } },
  ];
}

function documentBlocks(file: {
  filename?: string | undefined;
  file_data?: string | undefined;
}): Block[] {
  const data = DATA_URL.exec(file.file_data ?? "");
  if (data?.[1] !== "application/pdf")
    return textBlocks(`[the file ${file.filename ?? ""} was left out]`);
  return [
    {
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: data[2] ?? "" },
      ...(file.filename && { title: file.filename }),
    },
  ];
}

function userBlocks(content: string | ChatCompletionContentPart[]): Block[] {
  if (typeof content === "string") return textBlocks(content);
  return content.flatMap((part): Block[] => {
    switch (part.type) {
      case "text":
        return textBlocks(part.text);
      case "image_url":
        return imageBlocks(part.image_url.url);
      case "file":
        return documentBlocks(part.file);
      // recordings are never offered to this kind
      case "input_audio":
        return [];
      default:
        return part satisfies never;
    }
  });
}

// ids made by other providers may hold characters this API refuses
const portableId = (id: string): string => id.replace(/[^a-zA-Z0-9_-]/g, "_");

const isFunctionCall = (
  call: ChatCompletionMessageToolCall,
): call is ChatCompletionMessageFunctionToolCall => call.type === "function";

const TypedSchema = z.looseObject({ type: z.string() });
const isBlocks = (data: unknown): data is Block[] =>
  Array.isArray(data) && data.every((block: unknown) => TypedSchema.safeParse(block).success);

interface Conversation {
  system: Anthropic.TextBlockParam[];
  turns: Turn[];
}

function assistantBlocks(
  message: Extract<StatefulMessage, { role: "assistant" }>,
): Anthropic.ContentBlockParam[] {
  const calls = (message.tool_calls ?? []).filter(isFunctionCall);
  return [
    ...textBlocks(message.content),
    ...calls.map((call): Block => ({
      type: "tool_use",
      id: portableId(call.id),
      name: call.function.name,
      input: toolInput(call.function.arguments),
    })),
  ];
}

function conversationOf(messages: readonly StatefulMessage[], providerId: string): Conversation {
  const system: Anthropic.TextBlockParam[] = [];
  const turns: Turn[] = [];
  // ids this connection made itself go back as they are
  const own = new Set<string>();
  const addUser = (content: Block[]): void => {
    if (content.length === 0) return;
    const last = turns.at(-1);
    // results of parallel calls have to share one message, words said after them follow in it
    if (last?.role === "user") last.content.push(...content);
    else turns.push({ role: "user", content: [...content] });
  };
  for (const message of messages) {
    switch (message.role) {
      case "system":
      case "developer":
        if (turns.length > 0) addUser(textBlocks(message.content));
        else system.push(...textBlocks(message.content));
        break;
      case "user":
        addUser(userBlocks(message.content));
        break;
      case "assistant": {
        const state = message.provider_state;
        if (state?.providerId === providerId && isBlocks(state.data)) {
          for (const block of state.data) if (block.type === "tool_use") own.add(block.id);
          turns.push({ role: "assistant", content: state.data });
          break;
        }
        const content = assistantBlocks(message);
        if (content.length > 0) turns.push({ role: "assistant", content });
        break;
      }
      case "tool": {
        const [result] = textBlocks(message.content);
        const id = message.tool_call_id;
        addUser([
          {
            type: "tool_result",
            tool_use_id: own.has(id) ? id : portableId(id),
            ...(result && { content: result.text }),
          },
        ]);
        break;
      }
      case "function":
        break;
      default:
        message satisfies never;
    }
  }
  // a request made of instructions alone still needs a message to answer
  if (turns.length === 0) {
    const last = system.pop();
    if (last) turns.push({ role: "user", content: [last] });
  }
  return { system, turns };
}

const toolsOf = (tools: readonly ChatCompletionTool[]): Anthropic.Tool[] =>
  tools
    .filter((tool) => tool.type === "function")
    .map(({ function: tool }) => ({
      name: tool.name,
      ...(tool.description && { description: tool.description }),
      input_schema: { ...tool.parameters, type: "object" },
    }));

const CACHE_MARK = { cache_control: { type: "ephemeral" } } as const;

const marked = (block: Block): Block =>
  block.type === "thinking" || block.type === "redacted_thinking"
    ? block
    : { ...block, ...CACHE_MARK };

// one mark keeps the tools and the instructions, the other follows the end of the growing run
function withCacheMarks({ system, turns }: Conversation): Conversation {
  const last = turns.at(-1);
  const end = (last?.content.length ?? 0) - 1;
  return {
    system: system.map((block, index) => (index === 0 ? { ...block, ...CACHE_MARK } : block)),
    turns: last
      ? [
          ...turns.slice(0, -1),
          {
            ...last,
            content: last.content.map((block, index) => (index === end ? marked(block) : block)),
          },
        ]
      : turns,
  };
}

type MessagesBody = Pick<
  Anthropic.MessageCreateParamsStreaming,
  "messages" | "system" | "tools" | "tool_choice"
>;

/** The conversation and the tools of a hub request as the Messages API takes them */
export function messagesBody(request: ChatRequest, providerId: string): MessagesBody {
  const open = toolsOf(request.tools ?? []);
  const tools = open.length > 0 ? open : toolsOf(request.closedTools ?? []);
  const plain = conversationOf(request.messages, providerId);
  // a single question is never asked twice, so writing it to the cache would only cost
  const repeats = tools.length > 0 || request.messages.some((message) => message.role === "tool");
  const { system, turns } = repeats ? withCacheMarks(plain) : plain;
  return {
    messages: turns,
    ...(system.length > 0 && { system }),
    ...(tools.length > 0 && {
      tools,
      tool_choice: { type: open.length > 0 ? "auto" : "none" },
    }),
  };
}
