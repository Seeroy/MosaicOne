import { AppError } from "@mosaic/core";
import { AiErrors } from "./errors.ts";

/** What one connection may ask at once; null: no limit of that kind */
export interface ProviderLimits {
  requestsPerMinute: number | null;
  maxConcurrent: number | null;
}

export const DEFAULT_CONCURRENCY = 8;
/** How long a request waits for its turn before it counts as refused, so a spare model can answer instead */
export const MAX_LIMIT_WAIT_MS = 30_000;

export const effectiveLimits = (
  kind: { requestsPerMinute?: number; concurrency?: number } | undefined,
  own: Partial<ProviderLimits> | undefined,
): ProviderLimits => ({
  requestsPerMinute: own?.requestsPerMinute ?? kind?.requestsPerMinute ?? null,
  maxConcurrent: own?.maxConcurrent ?? kind?.concurrency ?? DEFAULT_CONCURRENCY,
});

/** A place to hold a request back; the same one serves chat, jobs and automations */
export interface ProviderLimiter {
  run<T>(
    key: string,
    limits: ProviderLimits,
    signal: AbortSignal | undefined,
    call: () => Promise<T>,
  ): Promise<T>;
}

/** Takes a slot or says how long to wait; releases it when the request ends */
export type TryAcquire = (
  key: string,
  limits: ProviderLimits,
) => Promise<{ release: () => Promise<void> } | { waitMs: number }>;

const pause = (ms: number, signal: AbortSignal | undefined): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const stop = (): void => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });

export interface LimiterOptions {
  maxWaitMs?: number | undefined;
  now?: (() => number) | undefined;
}

export function createLimiter(
  tryAcquire: TryAcquire,
  options: LimiterOptions = {},
): ProviderLimiter {
  const maxWait = options.maxWaitMs ?? MAX_LIMIT_WAIT_MS;
  const now = options.now ?? Date.now;
  return {
    async run(key, limits, signal, call) {
      const deadline = now() + maxWait;
      for (;;) {
        const taken = await tryAcquire(key, limits);
        if ("release" in taken) {
          try {
            return await call();
          } finally {
            await taken.release();
          }
        }
        if (now() + taken.waitMs > deadline) {
          throw new AppError(AiErrors.AI_PROVIDER_RATE_LIMIT, {
            detail: "The hub's own limit for this provider: no free slot in time",
          });
        }
        await pause(taken.waitMs, signal);
      }
    },
  };
}

const MINUTE_MS = 60_000;
const BUSY_RETRY_MS = 50;

/** Counters of one process; the api and the worker share the Redis one instead */
export function createMemoryLimiter(options: LimiterOptions = {}): ProviderLimiter {
  const now = options.now ?? Date.now;
  const started = new Map<string, number[]>();
  const running = new Map<string, number>();
  return createLimiter(async (key, limits) => {
    const at = now();
    const recent = (started.get(key) ?? []).filter((time) => time > at - MINUTE_MS);
    started.set(key, recent);
    const busy = running.get(key) ?? 0;
    if (limits.maxConcurrent !== null && busy >= limits.maxConcurrent)
      return { waitMs: BUSY_RETRY_MS };
    if (limits.requestsPerMinute !== null && recent.length >= limits.requestsPerMinute) {
      return { waitMs: Math.max((recent[0] ?? at) + MINUTE_MS - at, BUSY_RETRY_MS) };
    }
    recent.push(at);
    running.set(key, busy + 1);
    return {
      release: async () => {
        running.set(key, Math.max((running.get(key) ?? 1) - 1, 0));
      },
    };
  }, options);
}
