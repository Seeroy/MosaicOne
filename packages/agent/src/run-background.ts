import { toLocale } from "@mosaic/i18n";
import { artifactRefOf } from "./artifact-tools.ts";
import { type BackgroundWork, UNDO_WINDOW_MS } from "./loop/params.ts";
import { redactSecrets, toolResultText } from "./redact.ts";
import type { ConversationStore, RunStore } from "./ports.ts";
import type { RunnerDeps } from "./runner.ts";

const BACKGROUND_TEXTS = {
  ru: {
    done: (label: string): string => `Готово: ${label}`,
    failed: (label: string, reason: string): string => `Не получилось: ${label}. ${reason}`,
  },
  en: {
    done: (label: string): string => `Done: ${label}`,
    failed: (label: string, reason: string): string => `It failed: ${label}. ${reason}`,
  },
} as const;

export type FollowDeps = Pick<
  RunnerDeps,
  "secrets" | "toolCalls" | "now" | "lateResult" | "log"
> & {
  conversations: Pick<ConversationStore, "addAssistantMessage">;
  runs: Pick<RunStore, "saveUsage">;
  meter: Pick<RunnerDeps["meter"], "totals">;
  /** the words of a failure for the owner; absent: the message of the error */
  explain?: ((error: unknown) => string) | undefined;
};

export interface FollowInput {
  runId: string;
  conversationId: string;
  triggerMessageId?: string | undefined;
  context: { locale: string };
}

/** Waits for work that outlived its run and reports it in the same conversation */
export function followBackground(
  deps: FollowDeps,
  input: FollowInput,
  work: BackgroundWork,
): Promise<void> {
  const secrets = deps.secrets ?? [];
  const texts = BACKGROUND_TEXTS[toLocale(input.context.locale)];
  const say = async (text: string): Promise<void> => {
    await deps.conversations.addAssistantMessage({
      conversationId: input.conversationId,
      runId: null,
      text,
      triggerMessageId: input.triggerMessageId,
    });
    await deps.runs.saveUsage?.(input.runId, deps.meter.totals);
  };
  const succeed = async (value: unknown): Promise<void> => {
    const now = (deps.now ?? ((): Date => new Date()))();
    await deps.toolCalls.update(work.toolCallId, {
      output: toolResultText(value, secrets),
      ...(work.reversible && { undoUntil: new Date(now.getTime() + UNDO_WINDOW_MS) }),
    });
    const told = texts.done(work.operation.label);
    await say(told);
    const artifact = artifactRefOf(work.name, value);
    if (artifact) await deps.lateResult?.({ text: told, artifactId: artifact.id });
  };
  const fail = async (error: unknown): Promise<void> => {
    const words = deps.explain?.(error) ?? (error instanceof Error ? error.message : String(error));
    const reason = redactSecrets(words, secrets).slice(0, 500);
    await deps.toolCalls.update(work.toolCallId, { status: "error", error: reason });
    const failed = texts.failed(work.operation.label, reason);
    await say(failed);
    // a chat that was told a picture would follow is told that it will not
    if (work.name === "generate_image") await deps.lateResult?.({ text: failed });
  };
  return work.operation.done
    .then(succeed, fail)
    .catch((error: unknown) => deps.log?.(`background work ${work.name}: ${String(error)}`));
}
