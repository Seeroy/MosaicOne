import { setTimeout as sleep } from "node:timers/promises";
import { AppError } from "@mosaic/core";
import { APIConnectionError, APIError } from "openai";
import { EndpointRejectedError } from "./endpoint-guard.ts";
import { AiErrors } from "./errors.ts";

/** How a failed model request is sent again (ADR-0054) */
export interface RetryPolicy {
  delayMs: number;
  maxRetries: number;
}

export const DEFAULT_RETRY: RetryPolicy = { delayMs: 5000, maxRetries: 3 };
/** A provider that asks to wait longer than this is not coming back in a moment */
export const MAX_RETRY_AFTER_MS = 60_000;

const TRANSIENT_CODES: ReadonlySet<string> = new Set([
  AiErrors.AI_PROVIDER_UNAVAILABLE,
  AiErrors.AI_TIMEOUT,
  AiErrors.AI_PROVIDER_RATE_LIMIT,
]);

// an error sent inside a stream has no status, only its own code says what it is
const PERMANENT_STREAM_CODES: ReadonlySet<string> = new Set([
  "insufficient_quota",
  "invalid_api_key",
  "content_filter",
  "content_policy_violation",
  "context_length_exceeded",
]);

const passes = (status: number): boolean => status === 408 || status === 429 || status >= 500;

function isTransient(error: AppError): boolean {
  if (!TRANSIENT_CODES.has(error.code)) return false;
  const { cause } = error;
  if (cause instanceof APIConnectionError) {
    // the SDK wraps what its fetch threw, an address the hub refuses stays refused
    return !(cause.cause instanceof EndpointRejectedError) || cause.cause.unresolved;
  }
  // the hub's own limiter, or a stream that broke off half way
  if (!(cause instanceof APIError)) return true;
  if (cause.status !== undefined) return passes(Number(cause.status));
  const code = String(cause.code ?? "");
  return /^\d{3}$/.test(code) ? passes(Number(code)) : !PERMANENT_STREAM_CODES.has(code);
}

function retryAfterMs(error: AppError, now: number): number {
  const headers = error.cause instanceof APIError ? error.cause.headers : undefined;
  if (!headers) return 0;
  const millis = headers.get("retry-after-ms");
  if (millis !== null && Number.isFinite(Number(millis))) return Number(millis);
  const value = headers.get("retry-after");
  if (value === null) return 0;
  if (Number.isFinite(Number(value))) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? 0 : at - now;
}

/** How long to wait before the same request is worth sending again; null: it is not */
export function retryWaitOf(error: AppError, delayMs: number, now = Date.now()): number | null {
  if (!isTransient(error)) return null;
  const asked = retryAfterMs(error, now);
  return asked > MAX_RETRY_AFTER_MS ? null : Math.max(delayMs, asked);
}

export interface RetryWait {
  /** the number of the coming retry, from one */
  attempt: number;
  maxAttempts: number;
  /** the catalog code of the failure */
  code: string;
  waitMs: number;
}

export interface RetryHooks {
  /** the request failed and will be sent again after the wait */
  waiting(wait: RetryWait): Promise<void>;
  /** the wait is over */
  resumed(): Promise<void>;
}

/** Sends a request again while its failure is a passing one; an abort ends a wait at once */
export async function withRetry<T>(
  call: () => Promise<T>,
  signal: AbortSignal,
  policy: RetryPolicy,
  hooks: RetryHooks,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await call();
    } catch (error: unknown) {
      if (signal.aborted || attempt > policy.maxRetries || !(error instanceof AppError))
        throw error;
      const waitMs = retryWaitOf(error, policy.delayMs);
      if (waitMs === null) throw error;
      await hooks.waiting({ attempt, maxAttempts: policy.maxRetries, code: error.code, waitMs });
      await sleep(waitMs, undefined, { signal });
      await hooks.resumed();
    }
  }
}
