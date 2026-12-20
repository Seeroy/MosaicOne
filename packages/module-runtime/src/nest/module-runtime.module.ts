import { createRedisLimiter } from "@mosaic/agent/limiter";
import { createModuleAi } from "@mosaic/agent/module-ai";
import { createRedisReservations } from "@mosaic/agent/reservations";
import { createEndpointGuard, type GuardOptions, type ProviderRegistry } from "@mosaic/ai";
import { ArtifactService } from "@mosaic/artifacts";
import {
  type DynamicModule,
  Global,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { type Database, PRISMA, RateLimiter, REDIS, SecretBox } from "@mosaic/core";
import { Redis } from "ioredis";
import { Pool } from "pg";
import { createArtifactsSink } from "../artifacts-sink.ts";
import { createAttachmentsSink } from "../attachments/attachments-sink.ts";
import { upgradeBuiltins } from "../builtin-upgrade.ts";
import { createCoreServices } from "../core-services.ts";
import { crashPorts, hostCrashReporter } from "../host-crash.ts";
import { databaseAccess } from "../manager/access.ts";
import type { ManagerOptions } from "../manager/options.ts";
import { ModuleManager } from "../manager.ts";
import { moduleDatabaseUrl, schemaName } from "../module-db.ts";
import { protectSchema } from "../rls/policies.ts";
import { provisionShareView } from "../rls/share-view.ts";
import { createSchedulerSink } from "../scheduler-sink.ts";
import { ModuleEventSubscriber } from "./module-event-subscriber.ts";
import { UiChangeSubscriber } from "./ui-changes.ts";
import { manifestOf, ModulePackages } from "./module-packages.ts";
import {
  ChangeSchema,
  MODULES_CHANNEL,
  type ModuleChange,
  publishModuleChange,
} from "./module-changes.ts";

const OPTIONS = Symbol("MODULE_RUNTIME_OPTIONS");

export type ModuleRuntimeOptions = Omit<ManagerOptions, "prisma" | "ai" | "providers"> & {
  /** the AI layer of this process: modules add provider kinds to it and ask its models through `ctx.ai` */
  ai: { providers: ProviderRegistry; guard: GuardOptions; timeoutMs: number };
  redisUrl: string;
  /** sources of the modules that came with the hub; installed built-in ones are upgraded from here on start */
  builtinDir?: string | undefined;
};

function readChange(message: string): ModuleChange | undefined {
  try {
    return ChangeSchema.parse(JSON.parse(message));
  } catch {
    return undefined;
  }
}

/** Activates installed modules on start and follows install, update and remove messages afterwards */
@Injectable()
export class ModuleSync implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(ModuleSync.name);
  private subscriber: Redis | undefined;
  /** changes of one module run one after another, the first of them after the start */
  private readonly queues = new Map<string, Promise<void>>();

  constructor(
    readonly manager: ModuleManager,
    @Inject(OPTIONS) private readonly options: ModuleRuntimeOptions,
    @Inject(PRISMA) private readonly prisma: Database,
  ) {}

  /** A failed upgrade leaves the older version running and never stops the start */
  private async upgrade(): Promise<void> {
    const { builtinDir, databaseUrl, redisUrl, dataDir, secret } = this.options;
    if (builtinDir === undefined) return;
    const admin = new Pool({ connectionString: databaseUrl, max: 3 });
    try {
      const done = await upgradeBuiltins(
        { prisma: this.prisma, admin, dataDir, secret },
        builtinDir,
      );
      for (const { slug, from, to, error } of done) {
        if (error === undefined) {
          this.logger.log(
            from === ""
              ? `module ${slug}: installed ${to}`
              : `module ${slug}: upgraded ${from} to ${to}`,
          );
          // a process that is already running picks the new build up too
          await publishModuleChange(redisUrl, { slug, action: "activate" });
        } else this.logger.warn(`module ${slug} stays at ${from}, ${to} failed: ${error}`);
      }
    } catch (error: unknown) {
      this.logger.warn(`built-in modules were not upgraded: ${String(error)}`);
    } finally {
      await admin.end();
    }
  }

  /** a package whose tables could not be put under the policies does not run at all */
  private async protectInstalled(): Promise<void> {
    const rows = await this.prisma.modulePackage.findMany();
    for (const row of rows) {
      const { slug } = row;
      const url = moduleDatabaseUrl(this.options.databaseUrl, this.options.secret, slug);
      try {
        const { shares } = manifestOf(row);
        if (shares.length > 0) await this.provisionShares(slug);
        await protectSchema(url, schemaName(slug), shares);
      } catch (error: unknown) {
        this.logger.error(`module ${slug}: tables were not protected: ${String(error)}`);
        await this.prisma.modulePackage.update({
          where: { slug },
          data: { status: "error", lastError: `Tables were not protected: ${String(error)}` },
        });
      }
    }
  }

  /** the view of grants is made by the core's own database user, which a module's role is not */
  private async provisionShares(slug: string): Promise<void> {
    const admin = new Pool({ connectionString: this.options.databaseUrl, max: 1 });
    try {
      await provisionShareView(admin, slug, schemaName(slug));
    } finally {
      await admin.end();
    }
  }

  async onModuleInit(): Promise<void> {
    await this.upgrade();
    await this.protectInstalled();
    const started = Promise.withResolvers<void>();
    const subscriber = new Redis(this.options.redisUrl);
    this.subscriber = subscriber;
    subscriber.on("message", (_channel, message) => this.enqueue(message, started.promise));
    // before the start, so that a host the worker brings up meanwhile is not missed
    await subscriber.subscribe(MODULES_CHANNEL);
    try {
      await this.manager.activateAll();
      for (const { slug } of await this.prisma.modulePackage.findMany()) {
        await this.announceHost(slug);
      }
    } finally {
      started.resolve();
    }
  }

  private enqueue(message: string, started: Promise<void>): void {
    const change = readChange(message);
    if (!change) {
      this.logger.error(`unreadable module change: ${message}`);
      return;
    }
    const previous = this.queues.get(change.slug) ?? started;
    this.queues.set(
      change.slug,
      previous.then(() => this.apply(change)),
    );
  }

  private async apply({ slug, action }: ModuleChange): Promise<void> {
    try {
      if (action === "activate") await this.activate(slug);
      else if (action === "ready") await this.attach(slug);
      else await this.manager.deactivate(slug);
      this.logger.log(`module ${slug}: ${action}`);
    } catch (error: unknown) {
      this.logger.error(`module ${slug}: ${action} failed: ${String(error)}`);
    }
  }

  private async activate(slug: string): Promise<void> {
    // the old host is still up and about to go: connecting now would fail or meet the old build
    if (await this.manager.follows(slug)) return this.manager.deactivate(slug);
    await this.manager.activateRecording(slug);
    await this.announceHost(slug);
  }

  private async attach(slug: string): Promise<void> {
    if (await this.manager.follows(slug)) await this.manager.activateRecording(slug);
  }

  /** tells the api that a host of this worker is up */
  private async announceHost(slug: string): Promise<void> {
    if (this.options.hosts.mode !== "spawn") return;
    if (this.manager.instance(slug)?.where !== "host") return;
    await publishModuleChange(this.options.redisUrl, { slug, action: "ready" });
  }

  async onApplicationShutdown(): Promise<void> {
    this.subscriber?.disconnect();
    await this.manager.stopAll();
  }
}

@Global()
@Module({})
export class ModuleRuntimeModule {
  static forRoot(options: ModuleRuntimeOptions): DynamicModule {
    return {
      module: ModuleRuntimeModule,
      providers: [
        { provide: OPTIONS, useValue: options },
        {
          provide: ModuleManager,
          inject: [PRISMA, ArtifactService, REDIS],
          useFactory: (prisma: Database, artifacts: ArtifactService, redis: Redis) =>
            new ModuleManager({
              ...options,
              providers: options.ai.providers,
              ai: createModuleAi({
                prisma,
                secrets: new SecretBox(options.secret),
                reservations: createRedisReservations(redis),
                runtime: {
                  providers: options.ai.providers,
                  guardedFetch: createEndpointGuard(options.ai.guard).guardedFetch,
                  timeoutMs: options.ai.timeoutMs,
                  limiter: createRedisLimiter(redis),
                },
              }),
              schedules: createSchedulerSink(prisma),
              core: createCoreServices(prisma, {
                secret: options.secret,
                limiter: new RateLimiter(redis),
              }),
              onHostCrash: hostCrashReporter(crashPorts(prisma)),
              artifactLibrary: createArtifactsSink(artifacts),
              attachments: createAttachmentsSink(prisma, artifacts, options.secret),
              access: databaseAccess(prisma),
              prisma,
            }),
        },
        {
          provide: ModulePackages,
          inject: [PRISMA, ModuleManager],
          useFactory: (prisma: Database, manager: ModuleManager) =>
            new ModulePackages(prisma, manager, {
              dataDir: options.dataDir,
              databaseUrl: options.databaseUrl,
              redisUrl: options.redisUrl,
              secret: options.secret,
            }),
        },
        ModuleSync,
        ModuleEventSubscriber,
        UiChangeSubscriber,
      ],
      exports: [ModuleManager, ModulePackages],
    };
  }
}
