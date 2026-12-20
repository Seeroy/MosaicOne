import { AgentRunExecutor } from "@mosaic/agent/executor";
import { RedisEventSink } from "@mosaic/agent/redis";
import { markWaiting, RUN_SLOTS } from "@mosaic/agent/run-queue";
import { RunSweeper } from "@mosaic/agent/run-watch";
import { SHUTDOWN_REASON, moduleToolHost } from "@mosaic/agent";
import {
  createEndpointGuard,
  createStrictEndpointGuard,
  type GuardOptions,
  type ProviderRegistry,
} from "@mosaic/ai";
import { Extensions } from "@mosaic/extensions";
import { BackgroundPoller, BackgroundRunner, JobPoller, JobRunner } from "@mosaic/jobs";
import { ArtifactService, FontLibrary } from "@mosaic/artifacts";
import { type Database, InjectPrisma, InjectRedis, SecretBox } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { z } from "zod";
import { createExecutor } from "./agent-executor.ts";
import { RunDispatcher } from "./run-dispatcher.ts";
import { startMcpChecks } from "./mcp-checks.ts";
import { SpareSlots } from "./spare-slots.ts";
import type { TelegramOutboxOptions } from "./telegram-outbox.ts";

const OPTIONS = Symbol("AGENT_WORKER_OPTIONS");
const QUEUE = "agent.run";
const JobSchema = z.object({ runId: z.uuid() });

export interface AgentWorkerOptions {
  providers: ProviderRegistry;
  redisUrl: string;
  secretsKey: string;
  /** module packages live here, the drafts of the agent and the extensions beside them */
  dataDir: string;
  /** where the owner opens the hub: the OAuth of an MCP server comes back there */
  publicUrl: string | undefined;
  guard: GuardOptions;
  timeoutMs: number;
  /** the wait before a model request that failed for a moment is sent again */
  retryDelayMs: number;
  /** how often a run that is going is marked as held; a run that missed many marks is interrupted */
  heartbeatMs: number;
  /** how often runs, jobs and tasks that are due are looked for */
  queuePollMs: number;
  /** the breath between two runs of one background task */
  backgroundGapMs: number;
  web: { searxngUrl: string | undefined; domainIntervalMs: number };
  /** voice messages are fetched again for a model that hears them */
  telegram: TelegramOutboxOptions;
}

/** a stop from the api aborts the running one */
@Injectable()
class AgentRunWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(AgentRunWorker.name);
  private readonly running = new Map<string, AbortController>();
  private worker: Worker | undefined;
  private spares: SpareSlots | undefined;
  private stopListener: Redis | undefined;
  private jobs: JobPoller | undefined;
  private background: BackgroundPoller | undefined;
  private sweeper: RunSweeper | undefined;
  private dispatcher: RunDispatcher | undefined;
  private extensions: Extensions | undefined;
  private checks: Worker | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: AgentWorkerOptions,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly modules: ModuleManager,
    private readonly artifacts: ArtifactService,
    private readonly fonts: FontLibrary,
  ) {}

  /** a run that waits for its provider lends its slot and stops counting against its account */
  private setAside(runId: string): () => void {
    if (!this.running.has(runId)) return () => undefined;
    const mark = (waiting: boolean): void =>
      void markWaiting(this.prisma, runId, waiting).catch((error: unknown) =>
        this.logger.warn(`the wait of ${runId} was not noted: ${String(error)}`),
      );
    const release = this.spares?.lend();
    mark(true);
    return () => {
      release?.();
      mark(false);
    };
  }

  async onModuleInit(): Promise<void> {
    // module providers register while modules activate; a run that started earlier could not find its kind
    await this.modules.whenReady();
    // model providers may be private under the permission, the web and the skill sources never
    const providerGuard = createEndpointGuard(this.options.guard);
    const guard = createStrictEndpointGuard(this.options.guard);
    const outward = createStrictEndpointGuard({ allowHttp: false });
    const secrets = new SecretBox(this.options.secretsKey);
    // connections to MCP servers are opened by the first call of a run and closed when idle
    const extensions = new Extensions({
      prisma: this.prisma,
      secrets,
      fetch: guard.guardedFetch,
      checkAddress: guard.checkEndpoint,
      outward: { fetch: outward.guardedFetch, checkAddress: outward.checkEndpoint },
      dataDir: this.options.dataDir,
      publicUrl: this.options.publicUrl,
      redisUrl: this.options.redisUrl,
    });
    this.extensions = extensions;
    this.checks = startMcpChecks({
      extensions,
      prisma: this.prisma,
      redisUrl: this.options.redisUrl,
      log: (message) => this.logger.warn(message),
    });
    const executor = createExecutor({
      options: this.options,
      prisma: this.prisma,
      redis: this.redis,
      modules: this.modules,
      artifacts: this.artifacts,
      fonts: this.fonts,
      guard,
      providerGuard,
      secrets,
      extensions,
      logger: this.logger,
      // only a run of the queue holds one of its slots, jobs and tasks have pollers of their own
      idle: (runId) => this.setAside(runId),
    });

    this.sweeper = new RunSweeper({
      prisma: this.prisma,
      sink: new RedisEventSink(this.redis),
      heartbeatMs: this.options.heartbeatMs,
      log: (message) => this.logger.warn(message),
    });
    this.sweeper.start();

    this.stopListener = new Redis(this.options.redisUrl);
    this.stopListener
      .psubscribe("run:*:stop")
      .catch((error: unknown) => this.logger.error(String(error)));
    this.stopListener.on("pmessage", (_pattern, channel) => {
      const runId = /^run:(.+):stop$/.exec(channel)?.[1];
      if (runId) this.running.get(runId)?.abort();
    });

    this.dispatcher = new RunDispatcher({
      prisma: this.prisma,
      redisUrl: this.options.redisUrl,
      queue: QUEUE,
      intervalMs: this.options.queuePollMs,
      log: (message) => this.logger.warn(message),
    });
    this.consumeRuns(executor);
    this.dispatcher.start();
    this.startPollers(executor);
  }

  private consumeRuns(executor: AgentRunExecutor): void {
    const consume = (concurrency: number): Worker => {
      const worker = new Worker(
        QUEUE,
        async (job) => {
          const { runId } = JobSchema.parse(job.data);
          const controller = new AbortController();
          this.running.set(runId, controller);
          try {
            await executor.execute(runId, controller.signal);
          } finally {
            this.running.delete(runId);
          }
          // the next message of the chat does not wait for the timer
          void this.dispatcher?.dispatch();
        },
        { connection: { url: this.options.redisUrl }, concurrency },
      );
      worker.on("failed", (job, error) =>
        this.logger.error(`run ${job?.id} crashed: ${error.message}`),
      );
      return worker;
    };
    this.worker = consume(RUN_SLOTS);
    this.spares = new SpareSlots(
      () => consume(1),
      (message) => this.logger.warn(message),
    );
  }

  private startPollers(executor: AgentRunExecutor): void {
    // job runs share this executor, with their own limits and read-only tools (ADR-0015)
    this.jobs = new JobPoller({
      prisma: this.prisma,
      runner: new JobRunner({
        prisma: this.prisma,
        executor,
        artifacts: this.artifacts,
        hasTool: (name) => moduleToolHost(this.modules).find(name) !== undefined,
        log: (message) => this.logger.warn(message),
      }),
      intervalMs: this.options.queuePollMs,
      concurrency: 2,
      log: (message) => this.logger.warn(message),
    });
    this.jobs.start();
    // the runs of background tasks are agent runs too, started by their own chain (ADR-0051)
    this.background = new BackgroundPoller({
      prisma: this.prisma,
      runner: new BackgroundRunner({
        prisma: this.prisma,
        executor,
        gapMs: this.options.backgroundGapMs,
        log: (message) => this.logger.warn(message),
      }),
      intervalMs: this.options.queuePollMs,
      concurrency: 2,
      log: (message) => this.logger.warn(message),
    });
    this.background.start();
  }

  async onApplicationShutdown(): Promise<void> {
    await this.dispatcher?.stop();
    await this.sweeper?.stop();
    for (const controller of this.running.values()) controller.abort(SHUTDOWN_REASON);
    await this.jobs?.stop();
    await this.background?.stop();
    await Promise.all([this.worker?.close(), this.spares?.close()]);
    await this.checks?.close();
    await this.extensions?.close();
    this.stopListener?.disconnect();
  }
}

@Module({})
export class AgentWorkerModule {
  static forRoot(options: AgentWorkerOptions): DynamicModule {
    return {
      module: AgentWorkerModule,
      providers: [{ provide: OPTIONS, useValue: options }, AgentRunWorker],
    };
  }
}
