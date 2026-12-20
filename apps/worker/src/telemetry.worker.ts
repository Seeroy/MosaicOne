import { createStrictEndpointGuard } from "@mosaic/ai";
import { type Database, InjectPrisma, InjectRedis } from "@mosaic/core";
import { collectHost, readHttpErrors, readOnboarding, telemetryPass } from "@mosaic/instance";
import { CORE_VERSION } from "@mosaic/module-runtime";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import type { Redis } from "ioredis";
import { arch, cpus, platform, totalmem } from "node:os";
import { createSendGate } from "./send-gate.ts";

const OPTIONS = Symbol("TELEMETRY_OPTIONS");
const CHECK_EVERY_MS = 60_000;

export interface TelemetryOptions {
  /** the collector; without it nothing is ever sent */
  url: string | undefined;
  /** MOSAIC_TELEMETRY as it stands in the environment */
  environment: Record<string, string | undefined>;
  install: string;
  telegramEnabled: boolean;
  guard: { allowPrivate: boolean; allowHttp: boolean };
}

/** nothing is collected or sent until the owner chose to send and the environment allows it (ADR-0021) */
@Injectable()
class TelemetryWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Telemetry");
  private timer: ReturnType<typeof setInterval> | undefined;
  private running = false;
  private readonly gate = createSendGate();

  constructor(
    @Inject(OPTIONS) private readonly options: TelemetryOptions,
    @InjectPrisma() private readonly prisma: Database,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.pass(), CHECK_EVERY_MS);
  }

  private async pass(): Promise<void> {
    if (this.running || !this.options.url || this.gate.closed()) return;
    this.running = true;
    try {
      const onboarding = await readOnboarding(this.prisma);
      const guard = createStrictEndpointGuard(this.options.guard);
      const result = await telemetryPass(this.prisma, {
        url: this.options.url,
        environment: this.options.environment,
        completedAt: onboarding.completedAt,
        httpErrors: () => readHttpErrors(this.redis),
        post: (url, init) => {
          this.gate.mark();
          return guard.guardedFetch(url, init);
        },
        host: () =>
          collectHost(
            {
              version: CORE_VERSION,
              install: this.options.install,
              telegramEnabled: this.options.telegramEnabled,
            },
            {
              platform: platform(),
              arch: arch(),
              cpus: cpus().length,
              totalMemBytes: totalmem(),
              bun: Bun.version,
              uptimeSeconds: process.uptime(),
            },
          ),
      });
      // no retry: the next attempt is the next day's report
      if (result === "refused") this.logger.debug("the collector did not accept the report");
    } catch (error: unknown) {
      this.logger.debug(
        `report not sent: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.running = false;
    }
  }

  onApplicationShutdown(): void {
    if (this.timer) clearInterval(this.timer);
  }
}

@Module({})
export class TelemetryModule {
  static forRoot(options: TelemetryOptions): DynamicModule {
    return {
      module: TelemetryModule,
      providers: [{ provide: OPTIONS, useValue: options }, TelemetryWorker],
    };
  }
}
