import type { Redis } from "ioredis";
import type { WebCache } from "../ports.ts";

/** The cache of pages, feeds and searches in Redis, shared by every worker process */
export class RedisWebCache implements WebCache {
  constructor(private readonly redis: Redis) {}

  get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async set(key: string, value: string, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, value, "EX", ttlSeconds);
  }
}
