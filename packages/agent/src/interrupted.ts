import { AgentErrors } from "./errors.ts";
import type { RunError } from "./events.ts";

/** abort reason of a closing worker, nobody asked to stop the run */
export const SHUTDOWN_REASON = "shutdown";

export const interruptedError: RunError = { code: AgentErrors.AGENT_RUN_INTERRUPTED };

export const cutByShutdown = (signal: AbortSignal): boolean =>
  signal.aborted && signal.reason === SHUTDOWN_REASON;
