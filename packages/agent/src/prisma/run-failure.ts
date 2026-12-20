import { rawErrorDetails, toAiError } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import type { AgentEvent } from "../events.ts";
import { forcedEnd } from "../forced-end.ts";
import type { EventSink } from "../ports.ts";
import { redactSecrets } from "../redact.ts";
import type { PrismaRuns } from "./run-store.ts";

/** What broke before the loop started (no role, bad key store): the run still ends in a typed state */
export async function failRun(
  run: { id: string; runs: PrismaRuns; sink: EventSink; secrets: readonly string[] },
  signal: AbortSignal,
  error: unknown,
): Promise<void> {
  const app =
    error instanceof AppError
      ? error
      : toAiError(error, (text) => redactSecrets(text, run.secrets));
  const forced = forcedEnd(signal);
  const status = forced?.status ?? "failed";
  const failure = forced
    ? forced.error
    : {
        code: app.code,
        ...(app.params && { params: app.params }),
        detail: redactSecrets(app.detail ?? rawErrorDetails(error), run.secrets),
      };
  await run.runs.finish(run.id, { status, steps: 0, usage: null, error: failure });
  const event: AgentEvent = { type: "run.finished", status, messageText: "", error: failure };
  await run.sink.publish(run.id, event);
}
