import { type DynamicModule, Global, Module, type OnApplicationShutdown } from "@nestjs/common";
import { Redis } from "ioredis";
import { RateLimiter } from "./rate-limiter.ts";
import { InjectRedis, REDIS } from "./redis.token.ts";

/** Shared connection for caches and rate limits; BullMQ and Socket.IO open their own */
@Global()
@Module({})
export class RedisModule implements OnApplicationShutdown {
  constructor(@InjectRedis() private readonly redis: Redis) {}

  static forRoot(redisUrl: string): DynamicModule {
    return {
      module: RedisModule,
      providers: [{ provide: REDIS, useFactory: () => new Redis(redisUrl) }, RateLimiter],
      exports: [REDIS, RateLimiter],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    await this.redis.quit();
  }
}
