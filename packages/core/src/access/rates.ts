import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import { CommonErrors, type ErrorCode } from "../errors/error-catalog.ts";
import type { RateLimiter } from "../redis/rate-limiter.ts";
import { type LimitKey, LimitErrors } from "./limits.ts";
import { readLimits } from "./rights.ts";

// how often an account may do a thing; counters live in Redis and are shared by every process (ADR-0078)

const RATES = {
  api: { limit: "requestsPerMinute", seconds: 60, refusal: CommonErrors.RATE_LIMITED },
  bot: { limit: "botPerMinute", seconds: 60, refusal: CommonErrors.RATE_LIMITED },
  runs: { limit: "runsPerHour", seconds: 3600, refusal: LimitErrors.AGENT_RUN_RATE_LIMITED },
  web: { limit: "webPerDay", seconds: 86_400, refusal: LimitErrors.WEB_SEARCH_RATE_LIMITED },
  network: {
    limit: "networkPerMinute",
    seconds: 60,
    refusal: LimitErrors.MODULE_NETWORK_RATE_LIMITED,
  },
  offers: {
    limit: "shareOffersPerDay",
    seconds: 86_400,
    refusal: LimitErrors.SHARE_OFFER_RATE_LIMITED,
  },
} as const satisfies Record<string, { limit: LimitKey; seconds: number; refusal: ErrorCode }>;

export type AccountRate = keyof typeof RATES;

export interface RateRefusal {
  limit: number;
  retryAfterSeconds: number;
  /** the one that went over, so a channel can say it once and then stay silent */
  first: boolean;
}

export interface RateGate {
  prisma: Database;
  limiter: RateLimiter;
}

/** counts one use; null while the account is within its limit */
export async function countAccountUse(
  gate: RateGate,
  userId: string,
  rate: AccountRate,
): Promise<RateRefusal | null> {
  const limits = await readLimits(gate.prisma, userId);
  if (limits === null) return null;
  const { limit, seconds } = RATES[rate];
  const max = limits[limit];
  const window = { name: `account:${rate}`, max, windowSeconds: seconds };
  const hit = await gate.limiter.hit(window, userId);
  if (hit.allowed) return null;
  // a second counter of the same window tells the first refusal from the ones after it
  const told = await gate.limiter.hit({ ...window, name: `account:${rate}:over`, max: 1 }, userId);
  return { limit: max, retryAfterSeconds: hit.retryAfterSeconds, first: told.allowed };
}

/** like `countAccountUse`, with the refusal thrown as the error of that rate */
export async function takeAccountRate(
  gate: RateGate,
  userId: string,
  rate: AccountRate,
): Promise<void> {
  const refused = await countAccountUse(gate, userId, rate);
  if (refused === null) return;
  throw new AppError(RATES[rate].refusal, {
    params: { limit: refused.limit, retryAfterSeconds: refused.retryAfterSeconds },
  });
}
