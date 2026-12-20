import { createRedisLimiter } from "@mosaic/agent/limiter";
import {
  type AiRuntime,
  createEndpointGuard,
  type GuardOptions,
  type ProviderRegistry,
} from "@mosaic/ai";
import { SecretBox } from "@mosaic/core";
import type { Redis } from "ioredis";

export interface ModelAccess {
  providers: ProviderRegistry;
  secretsKey: string;
  guard: GuardOptions;
  timeoutMs: number;
}

/** the options of a queue worker that calls models */
export interface ModelWorkerOptions extends ModelAccess {
  redisUrl: string;
}

/** the keys and the runtime a worker calls providers with; the limiter is shared through Redis */
export function modelCalls(
  access: ModelAccess,
  redis: Redis,
): { secrets: SecretBox; runtime: AiRuntime } {
  return {
    secrets: new SecretBox(access.secretsKey),
    runtime: {
      providers: access.providers,
      guardedFetch: createEndpointGuard(access.guard).guardedFetch,
      timeoutMs: access.timeoutMs,
      limiter: createRedisLimiter(redis),
    },
  };
}
