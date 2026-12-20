import {
  askAboutRecords,
  ASKS_QUEUE_NAME,
  sortAnswer,
  SortJobSchema,
  type SortDeps,
} from "@mosaic/agent/asks";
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

const OPTIONS = Symbol("ASKS_WORKER_OPTIONS");

@Injectable()
class AsksWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Asks");
  private readonly deps: SortDeps;
  private worker: Worker | undefined;
  private stopListening: (() => void) | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: ModelWorkerOptions,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() redis: Redis,
    private readonly modules: ModuleManager,
  ) {
    this.deps = {
      prisma,
      modules,
      ...modelCalls(options, redis),
    };
  }

  async onModuleInit(): Promise<void> {
    this.stopListening = askAboutRecords(this.prisma, this.modules, (message) =>
      this.logger.warn(message),
    );
    await this.modules.whenReady();
    this.worker = new Worker(
      ASKS_QUEUE_NAME,
      async (job) => {
        const answer = SortJobSchema.parse(job.data);
        if (!(await isActiveAccount(this.prisma, answer.userId))) return;
        await sortAnswer(this.deps, answer, (message) => this.logger.warn(message));
      },
      { connection: { url: this.options.redisUrl } },
    );
    this.worker.on("failed", (job, error) =>
      this.logger.error(`answer ${job?.id} was lost: ${error.message}`),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopListening?.();
    await this.worker?.close();
  }
}

@Module({})
export class AsksModule {
  static forRoot(options: ModelWorkerOptions): DynamicModule {
    return {
      module: AsksModule,
      providers: [{ provide: OPTIONS, useValue: options }, AsksWorker],
    };
  }
}
