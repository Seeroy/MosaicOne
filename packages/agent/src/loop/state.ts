import type { ChatCompletionMessageFunctionToolCall } from "openai/resources/chat/completions";
import { titleOfCall } from "../call-title.ts";
import type { ConfirmationLevel } from "../confirmation.ts";
import type { NewToolCall, ToolCallRecord, ToolSpec } from "../ports.ts";
import { redactSecrets } from "../redact.ts";
import { type ErrorStreak, errorStreak } from "./error-streak.ts";
import { type Exfiltration, newExfiltration } from "./exfiltration.ts";
import type { LoopParams } from "./params.ts";

/** What the calls of one run share */
export interface LoopState {
  params: LoopParams;
  /** the cards and questions that wait for the owner */
  pending: ToolCallRecord[];
  /** the model call whose tool calls are being answered, counted from 1 */
  step: number;
  errors: ErrorStreak;
  /** a plan or a question that waits for the owner holds back every other write of the same step */
  holdWrites: boolean;
  /** in a background task what waits holds them back for the rest of the run */
  blocked: boolean;
  /** once content of somebody else is in the run, "auto" asks again for the rest of it */
  broughtIn: boolean;
  /** the same, not counting the talk before the message being answered */
  broughtNow: boolean;
  /** what the run read of the owner and the links it may still open (see exfiltration.ts) */
  exfiltration: Exfiltration;
  secrets: readonly string[];
  now(): Date;
  redact(text: string): string;
  level(): Promise<ConfirmationLevel>;
  titleFor(spec: ToolSpec, input: unknown): Promise<string>;
  held(toolCallId: string, waits: boolean): Promise<void>;
}

export interface CallRequest {
  spec: ToolSpec;
  call: ChatCompletionMessageFunctionToolCall;
  input: unknown;
}

export function loopState(params: LoopParams): LoopState {
  const secrets = params.secrets ?? [];
  const state: LoopState = {
    params,
    pending: [],
    step: 0,
    errors: errorStreak(),
    holdWrites: false,
    blocked: false,
    broughtIn: params.confirmation?.broughtIn ?? false,
    broughtNow: params.confirmation?.broughtNow ?? params.confirmation?.broughtIn ?? false,
    exfiltration: newExfiltration(params),
    secrets,
    now: params.now ?? ((): Date => new Date()),
    redact: (text) => redactSecrets(text, secrets),
    level: async () => (await params.confirmation?.level()) ?? "ask",
    titleFor: (spec, input) => titleOfCall(params.tools, spec, input, params.context, secrets),
    async held(toolCallId, waits) {
      if (!params.task) return;
      if (waits) state.blocked = true;
      await params.task.held({ toolCallId, waits });
    },
  };
  return state;
}

type PendingCall = Pick<NewToolCall, "callId" | "name" | "title" | "kind" | "input" | "preview">;

/** Stores a call that waits for the owner and tells the clients about its card */
export async function holdForOwner(
  state: LoopState,
  card: PendingCall,
  stored?: (toolCallId: string) => Promise<void>,
): Promise<void> {
  const { params } = state;
  const record = await params.toolCalls.create({
    ...card,
    runId: params.runId,
    status: "pending",
    reversible: false,
    step: state.step,
  });
  state.pending.push(record);
  await stored?.(record.id);
  await params.sink.publish(params.runId, {
    type: "tool.pending",
    toolCallId: record.id,
    callId: card.callId,
    name: card.name,
    title: card.title,
    kind: card.kind,
    preview: record.preview,
    step: record.step,
  });
}

/** The answer to a call that could not even be made, counted like any error of a tool */
export function rejected(state: LoopState, name: string, message: string): string {
  const redacted = state.redact(message);
  state.errors.failed({ name, tool: name, message: redacted });
  return JSON.stringify({ error: redacted });
}
