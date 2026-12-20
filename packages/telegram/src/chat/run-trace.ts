import { RunningTools } from "../activity.ts";
import { marked } from "../marks.ts";
import type { ChatEvent, ShownView } from "../ports/chat-events.ts";
import { format } from "../texts.ts";
import { type FinishedCall, type PendingCall, unlinked } from "./replies.ts";
import type { ReplyStream } from "./reply-stream.ts";
import type { ChatScope, Texts } from "./scope.ts";

/** Telegram does not wait for a run: a run takes longer than the webhook may */
const RUN_TIMEOUT_MS = 15 * 60 * 1000;

type RunFinished = Extract<ChatEvent, { type: "run.finished" }>;

/** What a run left behind once it ended */
export interface RunTrace {
  partial: string;
  /** null when the run outlived the wait */
  done: RunFinished | null;
  undoable: FinishedCall[];
  /** what ran without a card and has no "Undo" to carry it into the chat */
  unasked: FinishedCall[];
  pending: PendingCall[];
  views: ShownView[];
  /** the artifacts made or changed, each sent once however often it was touched */
  artifacts: Set<string>;
}

const retryReason = (texts: Texts, code: string): string => {
  if (code === "AI_TIMEOUT") return texts.retry.timeout;
  return code === "AI_PROVIDER_RATE_LIMIT" ? texts.retry.rateLimit : texts.retry.unavailable;
};

/** how long one wait for the answers before it lasts; after it the run is picked up anew */
const TURN_TIMEOUT_MS = 60 * 60 * 1000;

/** Resolves with the first event of a run that waits for its turn; false when none came in time */
export async function waitForTurn(
  scope: ChatScope,
  telegramId: bigint,
  runId: string,
): Promise<boolean> {
  const { promise: waited, resolve: wake } = Promise.withResolvers<boolean>();
  const timer = setTimeout(() => wake(false), TURN_TIMEOUT_MS);
  const close = await scope.chat.follow(telegramId, runId, () => wake(true));
  const started = await waited;
  clearTimeout(timer);
  await close();
  return started;
}

/** Draws the progress of a run into its message and collects what has to be sent after it */
export async function followRun(
  scope: ChatScope,
  stream: ReplyStream,
  telegramId: bigint,
  runId: string,
): Promise<RunTrace> {
  const { texts } = scope;
  const trace: RunTrace = {
    partial: "",
    done: null,
    undoable: [],
    unasked: [],
    pending: [],
    views: [],
    artifacts: new Set(),
  };
  const running = new RunningTools();
  /** said while a failed model request waits to be sent again */
  let waiting: string | null = null;
  // a draft that showed words has lost its thinking block for good
  let worded = false;
  const write = (markdown: string): void => {
    worded = true;
    stream.live.update(markdown);
  };
  // what the agent is busy with: the thinking block before any text, a muted line under the text after it
  const showProgress = (): void => {
    const title = running.current();
    const busy = waiting ?? (title === null ? null : `${unlinked(title)}...`);
    const doing = busy === null ? null : marked("working", busy);
    if (trace.partial !== "")
      write(doing === null ? trace.partial : `${trace.partial}\n\n_${doing}_`);
    else if (stream.draft && !worded) stream.draft.thinking(doing ?? texts.thinkingBlock);
    else write(doing === null ? texts.thinking : `_${doing}_`);
  };
  const { promise: ended, resolve: wake } = Promise.withResolvers<void>();
  const timer = setTimeout(wake, RUN_TIMEOUT_MS);

  const close = await scope.chat.follow(telegramId, runId, (event) => {
    switch (event.type) {
      case "run.started":
        return;
      case "text":
        trace.partial = event.text;
        showProgress();
        return;
      case "tool.started":
        running.start(event.callId, event.title);
        showProgress();
        return;
      case "tool.finished":
        running.finish(event.callId);
        showProgress();
        if (event.undoable && event.toolCallId !== null) trace.undoable.push(event);
        else if (event.withoutCard) trace.unasked.push(event);
        if (event.artifactId !== undefined) trace.artifacts.add(event.artifactId);
        if (event.view && event.toolCallId !== null)
          trace.views.push({ sourceId: event.toolCallId, ...event.view });
        return;
      case "tool.pending":
        if (event.kind !== "read") trace.pending.push(event);
        return;
      // one line for the whole wait: a countdown would spend the edits Telegram allows
      case "model.retry":
        waiting = format(texts.retry.line, {
          reason: retryReason(texts, event.code),
          seconds: String(Math.ceil(event.waitMs / 1000)),
          attempt: String(event.attempt),
          max: String(event.maxAttempts),
        });
        showProgress();
        return;
      case "model.resumed":
        waiting = null;
        showProgress();
        return;
      case "run.finished":
        trace.done = event;
        wake();
        return;
      default:
        event satisfies never;
    }
  });
  await ended;
  clearTimeout(timer);
  await close();
  return trace;
}
