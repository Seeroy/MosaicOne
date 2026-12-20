import { createLimiter, type LimiterOptions, type ProviderLimiter } from "@mosaic/ai";
import type { Redis } from "ioredis";

// a request that never released its slot (a killed process) stops holding it after this long
const LEASE_MS = 10 * 60_000;
const MINUTE_MS = 60_000;
const BUSY_RETRY_MS = 200;

// check and take in one step so two processes cannot get the same slot; 0 taken, else ms to wait
const ACQUIRE = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - ${MINUTE_MS})
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now - ${LEASE_MS})
local concurrent = tonumber(ARGV[3])
if concurrent > 0 and redis.call('ZCARD', KEYS[2]) >= concurrent then return ${BUSY_RETRY_MS} end
local rpm = tonumber(ARGV[2])
if rpm > 0 and redis.call('ZCARD', KEYS[1]) >= rpm then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return math.max(tonumber(oldest[2]) + ${MINUTE_MS} - now, ${BUSY_RETRY_MS})
end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('ZADD', KEYS[2], now, ARGV[4])
redis.call('PEXPIRE', KEYS[1], ${MINUTE_MS})
redis.call('PEXPIRE', KEYS[2], ${LEASE_MS})
return 0
`;

/** The limits of a provider shared by every process of the hub */
export function createRedisLimiter(redis: Redis, options: LimiterOptions = {}): ProviderLimiter {
  const now = options.now ?? Date.now;
  return createLimiter(async (key, limits) => {
    const window = `ai:limit:${key}:window`;
    const running = `ai:limit:${key}:running`;
    const member = crypto.randomUUID();
    const waitMs = Number(
      await redis.eval(
        ACQUIRE,
        2,
        window,
        running,
        now(),
        limits.requestsPerMinute ?? 0,
        limits.maxConcurrent ?? 0,
        member,
      ),
    );
    if (waitMs > 0) return { waitMs };
    return {
      release: async () => {
        await redis.zrem(running, member);
      },
    };
  }, options);
}
