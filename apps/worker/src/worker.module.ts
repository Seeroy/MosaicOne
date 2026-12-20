import { fileURLToPath } from "node:url";
import { ArtifactsModule, createArtifactStorage, quotaBytesOf } from "@mosaic/artifacts";
import { DbModule, EventBusModule, SecretBox } from "@mosaic/core";
import { ModuleRuntimeModule } from "@mosaic/module-runtime";
import { type DynamicModule, Module } from "@nestjs/common";
import { ProviderRegistry } from "@mosaic/ai";
import { ArtifactSweeper } from "./artifacts.worker.ts";
import { AsksModule } from "./asks.worker.ts";
import { ExportModule } from "./export.worker.ts";
import { TelemetryModule } from "./telemetry.worker.ts";
import { SchedulerModule } from "./scheduler.worker.ts";
import { RatesModule } from "./rates.worker.ts";
import { UpdatesModule } from "./updates.worker.ts";
import { ModelsModule } from "./models.worker.ts";
import { AgentWorkerModule } from "./agent-run.worker.ts";
import { VoiceModule } from "./voice.worker.ts";
import { SearchAskWorkerModule } from "./search-ask.worker.ts";
import { PictureWorkerModule } from "./picture.worker.ts";
import { RedisModule } from "@mosaic/core";
import { telemetryUrl, type WorkerEnv } from "./env.ts";

const BUILTIN_MODULES = fileURLToPath(new URL("../../../modules/", import.meta.url));

@Module({})
export class WorkerModule {
  static forRoot(env: WorkerEnv): DynamicModule {
    SecretBox.acceptPrevious(env.SECRETS_ENCRYPTION_KEY_PREVIOUS);
    // modules that activate in the worker add provider kinds here, the agent runs read from it
    const providers = new ProviderRegistry();
    const telegram = {
      token: env.TELEGRAM_BOT_TOKEN,
      mode: env.TELEGRAM_MODE,
      apiRoot: env.TELEGRAM_API_ROOT,
      secretsKey: env.SECRETS_ENCRYPTION_KEY,
      publicUrl: env.PUBLIC_URL,
    };
    return {
      module: WorkerModule,
      providers: [ArtifactSweeper],
      imports: [
        DbModule.forRoot(env.DATABASE_URL),
        RedisModule.forRoot(env.REDIS_URL),
        ArtifactsModule.forRoot({
          storage: createArtifactStorage(env),
          quotaBytes: quotaBytesOf(env),
        }),
        EventBusModule.forRoot({ databaseUrl: env.DATABASE_URL, redisUrl: env.REDIS_URL }),
        RatesModule.forRoot({
          redisUrl: env.REDIS_URL,
          url: env.EXCHANGE_RATES_URL,
          everyHours: env.EXCHANGE_RATES_REFRESH_HOURS,
        }),
        UpdatesModule.forRoot({
          redisUrl: env.REDIS_URL,
          daily: env.NODE_ENV === "production",
          env,
        }),
        SchedulerModule.forRoot({
          tickMs: env.SCHEDULER_TICK_SECONDS * 1000,
          auditRetentionDays: env.AUDIT_RETENTION_DAYS,
          moduleData: { databaseUrl: env.DATABASE_URL, secret: env.SECRETS_ENCRYPTION_KEY },
          ai: {
            providers,
            secretsKey: env.SECRETS_ENCRYPTION_KEY,
            guard: {
              allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
              allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
            },
            timeoutMs: env.AI_TIMEOUT_MS,
          },
          push: {
            secretsKey: env.SECRETS_ENCRYPTION_KEY,
            guard: {
              allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
              allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
            },
            publicUrl: env.PUBLIC_URL,
          },
          telegram,
        }),
        ExportModule.forRoot(env.DATABASE_URL, env.MODULES_DATA_DIR),
        TelemetryModule.forRoot({
          url: telemetryUrl(env),
          environment: { MOSAIC_TELEMETRY: env.MOSAIC_TELEMETRY },
          install: env.MOSAIC_INSTALL,
          telegramEnabled: Boolean(env.TELEGRAM_BOT_TOKEN),
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
        }),
        ModelsModule.forRoot({
          providers,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
        }),
        AgentWorkerModule.forRoot({
          providers,
          redisUrl: env.REDIS_URL,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          dataDir: env.MODULES_DATA_DIR,
          publicUrl: env.PUBLIC_URL,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
          timeoutMs: env.AI_TIMEOUT_MS,
          retryDelayMs: env.AI_RETRY_DELAY_MS,
          heartbeatMs: env.RUN_HEARTBEAT_MS,
          queuePollMs: env.QUEUE_POLL_MS,
          backgroundGapMs: env.BACKGROUND_GAP_MS,
          web: { searxngUrl: env.SEARXNG_URL, domainIntervalMs: env.WEB_DOMAIN_INTERVAL_MS },
          telegram,
        }),
        AsksModule.forRoot({
          providers,
          redisUrl: env.REDIS_URL,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
          timeoutMs: env.AI_TIMEOUT_MS,
        }),
        VoiceModule.forRoot({
          providers,
          redisUrl: env.REDIS_URL,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
          timeoutMs: env.AI_TIMEOUT_MS,
          telegram,
        }),
        PictureWorkerModule.forRoot({
          providers,
          redisUrl: env.REDIS_URL,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
          timeoutMs: env.AI_TIMEOUT_MS,
        }),
        SearchAskWorkerModule.forRoot({
          providers,
          redisUrl: env.REDIS_URL,
          secretsKey: env.SECRETS_ENCRYPTION_KEY,
          guard: {
            allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
            allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
          },
          timeoutMs: env.AI_TIMEOUT_MS,
        }),
        // the worker spawns and supervises the hosts of isolated modules
        ModuleRuntimeModule.forRoot({
          process: "worker",
          ai: {
            providers,
            guard: {
              allowPrivate: env.ALLOW_PRIVATE_AI_ENDPOINTS,
              allowHttp: env.ALLOW_HTTP_AI_ENDPOINTS,
            },
            timeoutMs: env.AI_TIMEOUT_MS,
          },
          dataDir: env.MODULES_DATA_DIR,
          databaseUrl: env.DATABASE_URL,
          redisUrl: env.REDIS_URL,
          secret: env.SECRETS_ENCRYPTION_KEY,
          builtinDir:
            env.BUILTIN_MODULES_DIR ?? (env.NODE_ENV === "test" ? undefined : BUILTIN_MODULES),
          hosts: {
            mode: "spawn",
            socketDir: env.MODULES_DATA_DIR,
            hostScript: new URL("../../module-host/src/main.ts", import.meta.url).pathname,
          },
        }),
      ],
    };
  }
}
