import { AgentRunExecutor } from "@mosaic/agent/executor";
import { createRedisLimiter } from "@mosaic/agent/limiter";
import { DEFAULT_RETRY, type EndpointGuard } from "@mosaic/ai";
import type { ArtifactService, FontLibrary } from "@mosaic/artifacts";
import type { Database, SecretBox } from "@mosaic/core";
import type { Extensions } from "@mosaic/extensions";
import { cardDecided } from "@mosaic/jobs";
import { INSTALL_REQUESTS_CHANNEL, type ModuleManager } from "@mosaic/module-runtime";
import { createWebService, MemoryDomainLimiter } from "@mosaic/web-layer";
import { PrismaCustomSources } from "@mosaic/web-layer/prisma";
import { RedisWebCache } from "@mosaic/web-layer/redis";
import type { Logger } from "@nestjs/common";
import type { Redis } from "ioredis";
import type { AgentWorkerOptions } from "./agent-run.worker.ts";
import { executorTools } from "./executor-tools.ts";
import { TelegramOutbox } from "./telegram-outbox.ts";

export interface ExecutorParts {
  options: AgentWorkerOptions;
  prisma: Database;
  redis: Redis;
  modules: ModuleManager;
  artifacts: ArtifactService;
  fonts: FontLibrary;
  /** for the web tools */
  guard: EndpointGuard;
  /** for the calls to model providers */
  providerGuard: EndpointGuard;
  secrets: SecretBox;
  extensions: Extensions;
  logger: Logger;
  idle: (runId: string) => () => void;
}

/** the executor of every run of this process with the tools each kind of run gets */
export function createExecutor(deps: ExecutorParts): AgentRunExecutor {
  const { options, prisma, modules, artifacts, guard, providerGuard, secrets, extensions, logger } =
    deps;
  // one limiter for the process, so parallel runs still keep the pause between requests to a site
  const cache = new RedisWebCache(deps.redis);
  const limiter = new MemoryDomainLimiter(options.web.domainIntervalMs);
  const customSources = new PrismaCustomSources(prisma);
  const searxng = options.web.searxngUrl ? { baseUrl: options.web.searxngUrl } : undefined;
  const telegram = new TelegramOutbox(prisma, options.telegram);
  return new AgentRunExecutor({
    prisma,
    // the cache and the pause between requests to a site are shared by every run of the process
    web: (providerSearch) =>
      createWebService({
        fetch: guard.guardedFetch,
        cache,
        limiter,
        customSources,
        searxng,
        providerSearch,
      }),
    log: (message) => logger.warn(message),
    voiceFile: (fileId) => telegram.download(fileId),
    cardWithdrawn: (runId) => cardDecided(prisma, runId),
    idle: deps.idle,
    redis: deps.redis,
    secrets,
    knowledge: modules,
    retry: { ...DEFAULT_RETRY, delayMs: options.retryDelayMs },
    heartbeatMs: options.heartbeatMs,
    runtime: {
      providers: options.providers,
      guardedFetch: providerGuard.guardedFetch,
      timeoutMs: options.timeoutMs,
      limiter: createRedisLimiter(deps.redis),
    },
    ...executorTools({
      prisma,
      modules,
      artifacts,
      fonts: deps.fonts,
      extensions,
      dataDir: options.dataDir,
      announceInstall: async (requestId) => {
        await deps.redis.publish(INSTALL_REQUESTS_CHANNEL, JSON.stringify({ requestId }));
      },
    }),
    checkDraft: (slug, entity, payload) => modules.checkEntity(slug, entity, payload),
    artifacts: artifacts,
  });
}
