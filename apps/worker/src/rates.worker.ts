import { fetchRubPerUsd } from "@mosaic/ai";
import { type Database, InjectPrisma } from "@mosaic/core";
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

const OPTIONS = Symbol("RATES_OPTIONS");
const QUEUE = "maintenance";
const JOB = "refresh-rates";
const HOUR_MS = 60 * 60 * 1000;

export interface RatesOptions {
  redisUrl: string;
  url: string | undefined;
  everyHours: number;
}

/** one repeatable job for all workers; a failed fetch keeps the last rate, a too old one is ignored by the reader */
@Injectable()
class RatesWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("ExchangeRates");
  private queue: Queue | undefined;
  private worker: Worker | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: RatesOptions,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  async onModuleInit(): Promise<void> {
    const connection = { url: this.options.redisUrl };
    this.queue = new Queue(QUEUE, { connection });
    this.worker = new Worker(
      QUEUE,
      async (job) => (job.name === JOB ? this.refresh() : undefined),
      { connection },
    );
    this.worker.on("failed", (_job, error) => this.logger.warn(`refresh failed: ${error.message}`));
    await this.queue.upsertJobScheduler(
      "rates",
      { every: Math.round(this.options.everyHours * HOUR_MS) },
      { name: JOB },
    );
    // and once now, so a fresh install has a rate without waiting for the first interval
    await this.queue.add(
      JOB,
      {},
      { jobId: `rates-start-${Date.now()}`, removeOnComplete: true, removeOnFail: 20 },
    );
  }

  /** Stores the rate unless it is the one already stored; exported for the test through the module */
  async refresh(): Promise<void> {
    const rate = await fetchRubPerUsd({ url: this.options.url });
    const latest = await this.prisma.exchangeRate.findFirst({
      where: { currency: "RUB" },
      orderBy: { fetchedAt: "desc" },
    });
    if (
      latest &&
      Number(latest.perUsd) === rate &&
      Date.now() - latest.fetchedAt.getTime() < 20 * HOUR_MS
    )
      return;
    await this.prisma.exchangeRate.create({ data: { currency: "RUB", perUsd: rate } });
    this.logger.log(`RUB per USD: ${rate}`);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
    await this.queue?.close();
  }
}

@Module({})
export class RatesModule {
  static forRoot(options: RatesOptions): DynamicModule {
    return {
      module: RatesModule,
      providers: [{ provide: OPTIONS, useValue: options }, RatesWorker],
    };
  }
}
