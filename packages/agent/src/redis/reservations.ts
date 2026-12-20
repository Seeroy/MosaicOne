import type { Redis } from "ioredis";

export interface Hold {
  /** what is held under the key right now, this amount included */
  held: number;
  release(): Promise<void>;
}

/** counts calls in flight so parallel ones cannot all pass the same daily limit */
export interface Reservations {
  hold(key: string, amount: number): Promise<Hold>;
}

export function createMemoryReservations(): Reservations {
  const totals = new Map<string, number>();
  return {
    async hold(key, amount) {
      const held = (totals.get(key) ?? 0) + amount;
      totals.set(key, held);
      return {
        held,
        release: async () => {
          totals.set(key, (totals.get(key) ?? amount) - amount);
        },
      };
    },
  };
}

// a call that never released its amount (a killed process) stops holding it after this long
const LEASE_MS = 30 * 60_000;

// adds and sums in one step; the score is when a member expires, and each member ends with its amount
const HOLD = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
redis.call('ZADD', KEYS[1], ARGV[1] + ${LEASE_MS}, ARGV[2])
redis.call('PEXPIRE', KEYS[1], ${LEASE_MS})
local held = 0
for _, member in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
  held = held + tonumber(string.match(member, ':(%d+)$'))
end
return held
`;

/** Reservations shared by every process of the hub: api and worker see the calls of each other */
export function createRedisReservations(redis: Redis, now: () => number = Date.now): Reservations {
  return {
    async hold(key, amount) {
      const name = `ai:reserved:${key}`;
      const member = `${crypto.randomUUID()}:${amount}`;
      const held = Number(await redis.eval(HOLD, 1, name, now(), member));
      return {
        held,
        release: async () => {
          await redis.zrem(name, member);
        },
      };
    },
  };
}
