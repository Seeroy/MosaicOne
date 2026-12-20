import { Injectable } from "@nestjs/common";
import type { Redis } from "ioredis";
import { InjectRedis } from "./redis.token.ts";

export interface RateLimit {
  /** namespace of the counter, e.g. "login:ip" */
  name: string;
  max: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

// INCR and EXPIRE in one round trip, so a crash between them cannot leave a counter without TTL
const HIT = `
local count = redis.call("INCR", KEYS[1])
if count == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
return { count, redis.call("TTL", KEYS[1]) }`;

/** Fixed-window counters in Redis, shared by every api instance */
@Injectable()
export class RateLimiter {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  async hit(limit: RateLimit, key: string): Promise<RateLimitResult> {
    const [count, ttl] = (await this.redis.eval(
      HIT,
      1,
      this.key(limit, key),
      limit.windowSeconds,
    )) as [number, number];
    return { allowed: count <= limit.max, retryAfterSeconds: Math.max(ttl, 1) };
  }

  async reset(limit: RateLimit, key: string): Promise<void> {
    await this.redis.del(this.key(limit, key));
  }

  private key(limit: RateLimit, key: string): string {
    // hashed so raw IPs and emails never sit in Redis
    const digest = new Bun.CryptoHasher("sha256").update(key).digest("base64url");
    return `rate:${limit.name}:${digest}`;
  }
}
