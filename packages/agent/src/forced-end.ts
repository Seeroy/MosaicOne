import { AgentErrors } from "./errors.ts";
import type { RunError } from "./events.ts";
import { cutByShutdown, interruptedError } from "./interrupted.ts";

/** abort reason of an answer that cost as much as the owner allows one to cost */
export class RunCostLimit {
  constructor(readonly limitRub: number) {}
}

export const reachedCostLimit = (signal: AbortSignal): boolean =>
  signal.aborted && signal.reason instanceof RunCostLimit;

export interface ForcedEnd {
  status: "interrupted" | "failed";
  error: RunError;
}

/** How a run ends that something other than the owner's "stop" cut short; null for every other run */
export function forcedEnd(signal: AbortSignal): ForcedEnd | null {
  if (cutByShutdown(signal)) return { status: "interrupted", error: interruptedError };
  const reason: unknown = signal.aborted ? signal.reason : null;
  if (!(reason instanceof RunCostLimit)) return null;
  return {
    status: "failed",
    error: { code: AgentErrors.AGENT_RUN_COST_LIMIT, params: { limitRub: reason.limitRub } },
  };
}
