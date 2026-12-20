import type {
  ChatCompletionMessageParam,
  ChatCompletionMessageToolCall,
} from "openai/resources/chat/completions";
import { z } from "zod";
import type { ProviderState, StatefulMessage } from "./transport.ts";

// Gemini needs its thought signature back on the next step, travels as ProviderState

type Extra = Record<string, unknown>;

export interface ExtrasOwner {
  providerId: string;
  model: string;
}

// a signature belongs to the model that made it, so the model is kept beside the calls
const ToolExtrasSchema = z.object({
  model: z.string(),
  toolExtras: z.record(z.string(), z.record(z.string(), z.unknown())),
});

export function extrasState(
  owner: ExtrasOwner,
  extras: ReadonlyMap<string, Extra>,
): ProviderState | undefined {
  if (extras.size === 0) return undefined;
  const data: z.output<typeof ToolExtrasSchema> = {
    model: owner.model,
    toolExtras: Object.fromEntries(extras),
  };
  return { providerId: owner.providerId, data };
}

type SentToolCall = ChatCompletionMessageToolCall & { extra_content?: Extra };

function ownExtras(state: ProviderState | undefined, owner: ExtrasOwner): Record<string, Extra> {
  if (state?.providerId !== owner.providerId) return {};
  const read = ToolExtrasSchema.safeParse(state.data);
  return read.success && read.data.model === owner.model ? read.data.toolExtras : {};
}

/** extras go back only to the model that sent them, `unsigned` lets a spare continue another's turn */
export function addressedTo(
  messages: readonly StatefulMessage[],
  owner: ExtrasOwner,
  unsigned?: Extra,
): ChatCompletionMessageParam[] {
  return messages.map((message) => {
    const { provider_state: state, ...plain } = message;
    if (plain.role !== "assistant" || !plain.tool_calls) return plain;
    const extras = ownExtras(state, owner);
    const calls = plain.tool_calls.map((call, index): SentToolCall => {
      const extra = extras[call.id] ?? (index === 0 ? unsigned : undefined);
      return extra ? { ...call, extra_content: extra } : call;
    });
    return { ...plain, tool_calls: calls };
  });
}
