import { type Database, InjectPrisma } from "@mosaic/core";
import { checkUpdates, createUpdates, type UpdatesEnv } from "@mosaic/instance";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { Queue, Worker } from "bullmq";

const OPTIONS = Symbol("UPDATES_OPTIONS");
const QUEUE = "updates";
const DAY_MS = 24 * 60 * 60 * 1000;

export interface UpdatesOptions {
  redisUrl: string;
  /** false in development and tests, which never reach the network by themselves */
  daily: boolean;
  env: UpdatesEnv;
}

/** Once a day looks for newer versions of the hub and its packages and tells the administrators */
@Injectable()
class UpdatesWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Updates");
  private queue: Queue | undefined;
  private worker: Worker | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: UpdatesOptions,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  async onModuleInit(): Promise<void> {
    const connection = { url: this.options.redisUrl };
    this.queue = new Queue(QUEUE, { connection });
    if (!this.options.daily || this.options.env.UPDATE_CHECKS === "off") {
      // one scheduled by an earlier start would go on forever
      await this.queue.removeJobScheduler("daily");
      return;
    }
    const updates = createUpdates(this.prisma, this.options.env, (message) =>
      this.logger.warn(message),
    );
    this.worker = new Worker(QUEUE, () => checkUpdates(this.prisma, updates), { connection });
    this.worker.on("failed", (_job, error) => this.logger.warn(`check failed: ${error.message}`));
    await this.queue.upsertJobScheduler(
      "daily",
      { every: DAY_MS },
      { name: "check", opts: { removeOnComplete: true, removeOnFail: 20 } },
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }
}

@Module({})
export class UpdatesModule {
  static forRoot(options: UpdatesOptions): DynamicModule {
    return {
      module: UpdatesModule,
      providers: [{ provide: OPTIONS, useValue: options }, UpdatesWorker],
    };
  }
}
