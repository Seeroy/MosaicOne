import { ARTIFACT_STORAGE, ArtifactService, type ArtifactStorage } from "@mosaic/artifacts";
import { type Database, InjectPrisma } from "@mosaic/core";
import { expireExports, type ExportPorts, runNextExport } from "@mosaic/instance";
import { ModuleManager } from "@mosaic/module-runtime";
import { ModuleDrafts } from "@mosaic/studio";
import {
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationShutdown,
  type OnModuleInit,
} from "@nestjs/common";
import { Pool } from "pg";

const DATABASE_URL = Symbol("EXPORT_DATABASE_URL");
const DATA_DIR = Symbol("EXPORT_DATA_DIR");
const CHECK_EVERY_MS = 3_000;
const HUB_ROOT = new URL("../../../", import.meta.url).pathname;

/** also removes expired exports (spec 11.7) */
@Injectable()
class ExportWorker implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger("Export");
  private readonly pool: Pool;
  private readonly ports: ExportPorts;
  private timer: ReturnType<typeof setInterval> | undefined;
  private pass: Promise<void> | null = null;

  constructor(
    @Inject(DATABASE_URL) databaseUrl: string,
    @InjectPrisma() prisma: Database,
    artifacts: ArtifactService,
    @Inject(ARTIFACT_STORAGE) storage: ArtifactStorage,
    modules: ModuleManager,
    @Inject(DATA_DIR) dataDir: string,
  ) {
    this.pool = new Pool({ connectionString: databaseUrl, max: 2 });
    const drafts = new ModuleDrafts({ dataDir, hubRoot: HUB_ROOT });
    this.ports = { prisma, pool: this.pool, artifacts, storage, modules, dataDir, drafts };
  }

  onModuleInit(): void {
    this.timer = setInterval(() => this.start(), CHECK_EVERY_MS);
  }

  private start(): void {
    this.pass ??= this.work().finally(() => {
      this.pass = null;
    });
  }

  private async work(): Promise<void> {
    try {
      await expireExports(this.ports);
      const done = await runNextExport(this.ports);
      if (done?.error) this.logger.error(`export ${done.id} failed: ${done.error}`);
    } catch (error: unknown) {
      this.logger.error(`export pass failed: ${String(error)}`);
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.pass;
    await this.pool.end();
  }
}

@Module({})
export class ExportModule {
  static forRoot(databaseUrl: string, dataDir: string): DynamicModule {
    return {
      module: ExportModule,
      providers: [
        { provide: DATABASE_URL, useValue: databaseUrl },
        { provide: DATA_DIR, useValue: dataDir },
        ExportWorker,
      ],
    };
  }
}
