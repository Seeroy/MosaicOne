import { refreshStaleModelCaches } from "@mosaic/agent/model-cache";
import { createEndpointGuard, type GuardOptions, type ProviderRegistry } from "@mosaic/ai";
import { type Database, InjectPrisma, SecretBox } from "@mosaic/core";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";

const OPTIONS = Symbol("MODELS_OPTIONS");
// how often the lists are looked at; each one is asked for when it turns twelve hours old
const CHECK_EVERY_MS = 10 * 60 * 1000;
const LIST_TIMEOUT_MS = 30_000;

export interface ModelsOptions {
  providers: ProviderRegistry;
  secretsKey: string;
  guard: GuardOptions;
}

/** Keeps the model list of every connection fresh, so that pickers never wait for a provider */
@Injectable()
class ModelsRefresher implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("AiModels");
  private timer: ReturnType<typeof setInterval> | undefined;
  private running: Promise<void> | undefined;

  constructor(
    @Inject(OPTIONS) private readonly options: ModelsOptions,
    @InjectPrisma() private readonly prisma: Database,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => this.start(), CHECK_EVERY_MS);
    // connections made while the worker was down, or before lists were stored, get theirs at once
    this.start();
  }

  private start(): void {
    this.running ??= this.pass().finally(() => {
      this.running = undefined;
    });
  }

  private async pass(): Promise<void> {
    try {
      const guard = createEndpointGuard(this.options.guard);
      const { refreshed, failed } = await refreshStaleModelCaches(
        {
          prisma: this.prisma,
          secrets: new SecretBox(this.options.secretsKey),
          providers: this.options.providers,
          guardedFetch: guard.guardedFetch,
          timeoutMs: LIST_TIMEOUT_MS,
        },
        { log: (message) => this.logger.warn(message) },
      );
      if (refreshed > 0 || failed > 0) {
        this.logger.log(`model lists: ${refreshed} refreshed, ${failed} failed`);
      }
    } catch (error: unknown) {
      this.logger.error(`model refresh failed: ${String(error)}`);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }
}

@Module({})
export class ModelsModule {
  static forRoot(options: ModelsOptions): DynamicModule {
    return {
      module: ModelsModule,
      providers: [{ provide: OPTIONS, useValue: options }, ModelsRefresher],
    };
  }
}
