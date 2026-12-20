import type { ModelGateway, RetryPolicy, UsageMeter } from "@mosaic/ai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import type { Confirmation } from "../confirmation.ts";
import type { RunError, RunStatus } from "../events.ts";
import type { LongOperation } from "../long-operation.ts";
import type { PlanApprovalMode } from "../plan.ts";
import type {
  AuditSink,
  EventSink,
  PlanStore,
  ToolCallContext,
  ToolCallRecord,
  ToolCallStore,
  ToolHost,
} from "../ports.ts";

/** What a call answers when its work outlived the wait; stored, so it also tells that the work still goes on */
export const BACKGROUND_STATUS = "running_in_background";

/** Model calls since the owner's last input; the default of the spec */
export const DEFAULT_MAX_STEPS = 24;
/** How long a reversible write can be undone */
export const UNDO_WINDOW_MS = 10 * 60 * 1000;

export interface LoopParams {
  runId: string;
  gateway: ModelGateway;
  tools: ToolHost;
  toolCalls: ToolCallStore;
  sink: EventSink;
  audit?: AuditSink | undefined;
  meter: UsageMeter;
  context: ToolCallContext;
  messages: ChatCompletionMessageParam[];
  signal: AbortSignal;
  maxSteps?: number | undefined;
  /** a model request that failed for a moment is sent again; absent: only the SDK retries */
  retry?: RetryPolicy | undefined;
  /** told when the run starts to wait for its provider; the returned function ends that, stop included */
  idle?: (() => () => void) | undefined;
  /** exact secret values of this run (provider keys), hidden everywhere they could leak */
  secrets?: readonly string[] | undefined;
  /** the provider wants the reasoning of earlier turns back; absent: asked of the model that just answered */
  replayReasoning?: boolean | undefined;
  /** how long a tool that queued work is waited for */
  longWaitMs?: number | undefined;
  /** told about work that is still going when the wait ran out */
  onBackground?: ((work: BackgroundWork) => void) | undefined;
  /** the conversation's plan and its approval rule; without a store, plans are refused */
  plans?: PlanStore | undefined;
  conversationId?: string | undefined;
  planApproval?: PlanApprovalMode | undefined;
  /** nobody can press "Undo", so every write becomes a card (ADR-0015) */
  draftOnly?: boolean | undefined;
  /** the owner's setting that makes "ask" hold every write; read at every write, other levels ignore it */
  askBeforeWrite?: (() => Promise<boolean>) | undefined;
  /** the confirmation level of the conversation (ADR-0047); absent: the run asks; `draftOnly` wins over it */
  confirmation?: Confirmation | undefined;
  /** set for a run of a background task (ADR-0051) */
  task?: TaskRun | undefined;
  now?: (() => Date) | undefined;
}

/** reversible writes wait too, and an open question or needed card holds back all later writes */
export interface TaskRun {
  /** a card was made; `waits`: the task cannot go on until it is decided */
  held(card: { toolCallId: string; waits: boolean }): Promise<void>;
}

export interface BackgroundWork {
  toolCallId: string;
  name: string;
  reversible: boolean;
  operation: LongOperation;
}

export interface LoopResult {
  status: Extract<RunStatus, "completed" | "stopped" | "awaiting_confirmation" | "failed">;
  reply: string;
  steps: number;
  pending: ToolCallRecord[];
  /** why a run that gave up on its own did so; set with "failed" */
  error?: RunError | undefined;
}
