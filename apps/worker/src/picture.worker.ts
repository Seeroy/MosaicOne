import { toLocale } from "@mosaic/i18n";
import {
  drawQueuedPicture,
  PICTURE_QUEUE_NAME,
  PictureJobSchema,
  type QueuedPictureDeps,
} from "@mosaic/agent/queued-picture";
import { ArtifactService } from "@mosaic/artifacts";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  InjectRedis,
  isActiveAccount,
  runAsUser,
} from "@mosaic/core";
import { cardDecided } from "@mosaic/jobs";
import { ModuleManager } from "@mosaic/module-runtime";
import { errorTexts, format } from "@mosaic/telegram";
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

const OPTIONS = Symbol("PICTURE_WORKER_OPTIONS");

/** the words of the catalog; the raw text of a provider stays out of the chat (AGENTS.md rule 17) */
function explain(error: unknown, language: string): string {
  const known = error instanceof AppError ? error : null;
  const texts = errorTexts(toLocale(language), known?.code ?? CommonErrors.INTERNAL);
  if (!texts) return known?.code ?? CommonErrors.INTERNAL;
  return format(`${texts.title}. ${texts.explanation} ${texts.action}`, known?.params ?? {});
}

/** pictures the owner confirmed in a card (docs/spec.md 6.8) */
@Injectable()
class PictureWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Pictures");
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
    const deps: QueuedPictureDeps = {
      prisma: this.prisma,
      redis: this.redis,
      ...modelCalls(this.options, this.redis),
      artifacts: this.artifacts,
      explain,
      log: (message) => this.logger.warn(message),
    };
    this.worker = new Worker(
      PICTURE_QUEUE_NAME,
      async (job) => {
        const data = PictureJobSchema.parse(job.data);
        if (!(await isActiveAccount(this.prisma, data.userId))) return;
        await runAsUser(data.userId, { type: "user", id: data.userId }, async () => {
          const drawn = await drawQueuedPicture(deps, data, {
            interrupted: job.attemptsStarted > 1,
          });
          // a task that waited for this card goes on with the result in front of it
          if (drawn) await cardDecided(this.prisma, drawn.runId);
        });
      },
      { connection: { url: this.options.redisUrl }, concurrency: 2 },
    );
    this.worker.on("failed", (job, error) =>
      this.logger.error(`picture ${job?.id} crashed: ${error.message}`),
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.worker?.close();
  }
}

@Module({})
export class PictureWorkerModule {
  static forRoot(options: ModelWorkerOptions): DynamicModule {
    return {
      module: PictureWorkerModule,
      providers: [{ provide: OPTIONS, useValue: options }, PictureWorker],
    };
  }
}
