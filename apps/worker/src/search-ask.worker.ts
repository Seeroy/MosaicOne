import {
  ASK_DEADLINE_MS,
  askCancelKey,
  ASK_QUEUE_NAME,
  AskJobSchema,
  type AskOutcome,
  coreSearchProviders,
  createHubSearch,
} from "@mosaic/agent";
import { createAskExecutor } from "@mosaic/agent/ask";
import { AiErrors } from "@mosaic/ai";
import { ArtifactService } from "@mosaic/artifacts";
import { calendarAskReaders, calendarSearch } from "@mosaic/calendar";
import { type Database, InjectPrisma, InjectRedis, isActiveAccount } from "@mosaic/core";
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
import type { Redis } from "ioredis";
import { modelCalls, type ModelWorkerOptions } from "./model-calls.ts";

const OPTIONS = Symbol("SEARCH_ASK_OPTIONS");
const CANCEL_LOOK_MS = 300;

/** its own queue, so a long chat run does not hold a short answer back */
@Injectable()
class SearchAskWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(SearchAskWorker.name);
  private worker: Worker | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: ModelWorkerOptions,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
    private readonly modules: ModuleManager,
    private readonly artifacts: ArtifactService,
  ) {}

  async onModuleInit(): Promise<void> {
    // a provider a module adds registers while modules activate
    await this.modules.whenReady();
    const answer = createAskExecutor({
      prisma: this.prisma,
      ...modelCalls(this.options, this.redis),
      hub: createHubSearch(this.modules, [
        ...coreSearchProviders(this.prisma, this.artifacts),
        calendarSearch(this.prisma),
      ]),
      artifacts: this.artifacts,
      modules: this.modules,
      readers: (hidden) => calendarAskReaders(this.prisma, hidden),
    });
    this.worker = new Worker(
      ASK_QUEUE_NAME,
      async (job): Promise<AskOutcome> => {
        const asked = AskJobSchema.parse(job.data);
        const left = job.timestamp + ASK_DEADLINE_MS - Date.now();
        // nobody waits for it any more, so no money goes on it
        if (left <= 0) return { status: "failed", error: { code: AiErrors.AI_TIMEOUT } };
        if (!(await isActiveAccount(this.prisma, asked.userId))) return { status: "cancelled" };
        return this.unlessCancelled(String(job.id), (cancelled) =>
          answer(
            { id: String(job.id), ...asked },
            AbortSignal.any([cancelled, AbortSignal.timeout(left)]),
          ),
        );
      },
      { connection: { url: this.options.redisUrl }, concurrency: 2 },
    );
    this.worker.on("failed", (job, error) =>
      this.logger.error(`question ${job?.id} crashed: ${error.message}`),
    );
  }

  /** Runs the answer while watching for the owner taking the question back, which may happen at any moment */
  private async unlessCancelled(
    id: string,
    work: (cancelled: AbortSignal) => Promise<AskOutcome>,
  ): Promise<AskOutcome> {
    const cancel = new AbortController();
    const look = async (): Promise<void> => {
      if ((await this.redis.exists(askCancelKey(id))) === 1) cancel.abort();
    };
    await look();
    if (cancel.signal.aborted) return { status: "cancelled" };
    const watch = setInterval(() => {
      look().catch((error: unknown) =>
        this.logger.warn(`could not look for a cancel of ${id}: ${String(error)}`),
      );
    }, CANCEL_LOOK_MS);
    try {
      const outcome = await work(cancel.signal);
      return cancel.signal.aborted ? { status: "cancelled" } : outcome;
    } finally {
      clearInterval(watch);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
  }
}

@Module({})
export class SearchAskWorkerModule {
  static forRoot(options: ModelWorkerOptions): DynamicModule {
    return {
      module: SearchAskWorkerModule,
      providers: [{ provide: OPTIONS, useValue: options }, SearchAskWorker],
    };
  }
}
