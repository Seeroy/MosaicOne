import { type ModelGateway, type RetryPolicy, toAiError, type UsageMeter } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import type { Confirmation } from "./confirmation.ts";
import type { RunError } from "./events.ts";
import { forcedEnd } from "./forced-end.ts";
import { runLoop } from "./loop.ts";
import type { LoopResult, TaskRun } from "./loop/params.ts";
import type { AgentMode } from "./modes.ts";
import type { PlanApprovalMode } from "./plan.ts";
import type {
  AuditSink,
  ConversationStore,
  EventSink,
  HistoryMessage,
  MemoryStore,
  PlanStore,
  RunStore,
  SummaryStore,
  ToolCallContext,
  ToolCallStore,
  ToolHost,
} from "./ports.ts";
import type { ProjectSource } from "./project-context.ts";
import { redactSecrets } from "./redact.ts";
import { followBackground } from "./run-background.ts";
import { prepareRun } from "./run-context.ts";
import type { ToolHints } from "./tool-hints.ts";
import type { LoadedToolStore, ToolLimits } from "./tool-shelf.ts";

export interface RunnerDeps {
  gateway: ModelGateway;
  tools: ToolHost;
  toolCalls: ToolCallStore;
  conversations: ConversationStore;
  runs: RunStore;
  sink: EventSink;
  audit?: AuditSink | undefined;
  meter: UsageMeter;
  secrets?: readonly string[] | undefined;
  maxSteps?: number | undefined;
  /** see LoopParams.retry */
  retry?: RetryPolicy | undefined;
  /** see LoopParams.idle */
  idle?: (() => () => void) | undefined;
  /** runs once what the run did is stored and before the client is told it ended, however it ended */
  settle?: (() => Promise<void>) | undefined;
  plans?: PlanStore | undefined;
  /** the tool groups loaded in the part of the conversation; absent: they last for the run */
  loadedTools?: LoadedToolStore | undefined;
  /** see ToolLimits; absent: `TOOL_LIMITS` */
  toolLimits?: ToolLimits | undefined;
  memory?: MemoryStore | undefined;
  /** the project of the conversation, if it is in one */
  project?: ProjectSource | undefined;
  planApproval?: PlanApprovalMode | undefined;
  /** see LoopParams.draftOnly */
  draftOnly?: boolean | undefined;
  /** see LoopParams.askBeforeWrite */
  askBeforeWrite?: (() => Promise<boolean>) | undefined;
  /** see LoopParams.confirmation */
  confirmation?: Confirmation | undefined;
  /** see LoopParams.task */
  task?: TaskRun | undefined;
  /** see PromptInput.extensions; only a chat with the whole hub is told */
  extensions?: string | undefined;
  /** the room for history after the fixed part of the prompt, in tokens; absent: from the window of the model */
  historyBudgetTokens?: number | undefined;
  /** compresses the history that no longer fits; without it the oldest messages are simply left out */
  summaries?:
    | {
        store: SummaryStore;
        summarize(input: {
          previous: string | null;
          messages: readonly HistoryMessage[];
        }): Promise<string>;
      }
    | undefined;
  /** runs after the answer is stored and before the client is told the run ended, e.g. to title a new chat */
  afterAnswer?: ((answer: string) => Promise<void>) | undefined;
  /** what finished after the run did, for a chat that cannot see a later message of the conversation */
  lateResult?: ((result: { text: string; artifactId?: string }) => Promise<void>) | undefined;
  longWaitMs?: number | undefined;
  log?: ((message: string) => void) | undefined;
  now?: (() => Date) | undefined;
}

export interface RunInput {
  runId: string;
  conversationId: string;
  /** the owner's message that started the run; the history stops before it */
  triggerMessageId: string;
  /** the part of the main conversation that message is in; null for the first one and for every chat */
  partId?: string | null | undefined;
  userText: string;
  /** see ContextInput.userContent */
  userContent?: ChatCompletionContentPart[] | string | undefined;
  context: ToolCallContext;
  mode: AgentMode;
  /** the main conversation keeps a short tail and a summary; a chat keeps everything the window holds */
  conversationKind?: "main" | "chat" | "job" | undefined;
  /** web search in a clean chat; the other modes always have it */
  webSearch?: boolean | undefined;
  /** what the files of the project are searched for, when the message is not the owner's own words */
  projectQuery?: string | undefined;
  /** what besides the words points at tools, such as the screen the message was written beside */
  hints?: ToolHints | undefined;
  signal: AbortSignal;
}

function toRunError(error: unknown, secrets: readonly string[]): RunError {
  // internal error text never reaches the client
  const app =
    error instanceof AppError ? error : toAiError(error, (text) => redactSecrets(text, secrets));
  return {
    code: app.code,
    ...(app.params && { params: app.params }),
    ...(app.detail !== undefined && { detail: redactSecrets(app.detail, secrets) }),
  };
}

async function settled(deps: RunnerDeps, secrets: readonly string[]): Promise<void> {
  try {
    await deps.settle?.();
  } catch (error: unknown) {
    deps.log?.(`after the run: ${redactSecrets(String(error), secrets)}`);
  }
}

async function loop(
  deps: RunnerDeps,
  input: RunInput,
  secrets: readonly string[],
): Promise<LoopResult> {
  const { tools, messages, report } = await prepareRun(deps, input, secrets);
  await deps.runs.saveContext?.(input.runId, report);
  return runLoop({
    runId: input.runId,
    gateway: deps.gateway,
    tools,
    plans: input.mode === "clean" ? undefined : deps.plans,
    conversationId: input.conversationId,
    planApproval: deps.planApproval,
    draftOnly: deps.draftOnly,
    confirmation: deps.confirmation,
    askBeforeWrite: deps.askBeforeWrite,
    task: deps.task,
    toolCalls: deps.toolCalls,
    sink: deps.sink,
    audit: deps.audit,
    meter: deps.meter,
    context: input.context,
    messages,
    signal: input.signal,
    maxSteps: deps.maxSteps,
    retry: deps.retry,
    idle: deps.idle,
    secrets,
    longWaitMs: deps.longWaitMs,
    onBackground: (work) => void followBackground(deps, input, work),
    now: deps.now,
  });
}

/** Stores what the loop came to and tells the client the run ended */
async function complete(
  deps: RunnerDeps,
  input: RunInput,
  result: LoopResult,
  secrets: readonly string[],
): Promise<void> {
  // the owner's "stop" is not a failure, a closing worker and the cost limit are
  const forced = result.status === "stopped" ? forcedEnd(input.signal) : null;
  const status = forced?.status ?? result.status;
  const runError = forced?.error ?? result.error;
  const silent = result.pending.length > 0 || runError !== undefined;
  const text = result.reply.trim() || (silent ? "" : "(no answer)");
  if (text !== "") {
    await deps.conversations.addAssistantMessage({
      conversationId: input.conversationId,
      runId: input.runId,
      text,
      triggerMessageId: input.triggerMessageId,
    });
  }
  if (text !== "" && result.status === "completed") {
    try {
      await deps.afterAnswer?.(text);
    } catch (error: unknown) {
      deps.log?.(`after the answer: ${redactSecrets(String(error), secrets)}`);
    }
  }
  await settled(deps, secrets);
  const stopError = runError ? { error: runError } : {};
  await deps.runs.finish(input.runId, {
    status,
    steps: result.steps,
    usage: deps.meter.totals,
    ...stopError,
  });
  await deps.sink.publish(input.runId, { type: "usage", totals: deps.meter.totals });
  await deps.sink.publish(input.runId, {
    type: "run.finished",
    status,
    messageText: text,
    ...stopError,
  });
}

/** failures become a typed error on the run, never an exception for the queue to retry */
export async function runAgent(deps: RunnerDeps, input: RunInput): Promise<void> {
  const secrets = deps.secrets ?? [];
  await deps.runs.markRunning(input.runId);
  await deps.sink.publish(input.runId, { type: "run.started" });

  try {
    await complete(deps, input, await loop(deps, input, secrets), secrets);
  } catch (error: unknown) {
    await settled(deps, secrets);
    const forced = forcedEnd(input.signal);
    const status = forced?.status ?? "failed";
    const runError = forced?.error ?? toRunError(error, secrets);
    await deps.runs.finish(input.runId, {
      status,
      steps: 0,
      usage: deps.meter.totals,
      error: runError,
    });
    await deps.sink.publish(input.runId, {
      type: "run.finished",
      status,
      messageText: "",
      error: runError,
    });
  }
}
