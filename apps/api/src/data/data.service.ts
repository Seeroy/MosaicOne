import { ARTIFACT_STORAGE, ArtifactService, type ArtifactStorage } from "@mosaic/artifacts";
import {
  AppError,
  CommonErrors,
  type Database,
  endShares,
  InjectPrisma,
  RequestContext,
  runAsUser,
} from "@mosaic/core";
import type { DataExport } from "@mosaic/db";
import { discardExtensionFiles } from "@mosaic/extensions";
import { exportKey, moduleSchemas } from "@mosaic/instance";
import { schemaName } from "@mosaic/module-runtime";
import { ModuleDrafts } from "@mosaic/studio";
import { Inject, Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { Pool } from "pg";
import {
  type Counts,
  deleteBefore,
  deleteEverything,
  deleteInstanceRows,
  deleteModuleRows,
  deleteOwnedByModule,
} from "./delete-rows.ts";
import { inUserTransaction } from "./user-transaction.ts";

export const DATA_DATABASE_URL = Symbol("DATA_DATABASE_URL");
export const DATA_DIR = Symbol("DATA_DIR");

const EXPORTS_SHOWN = 5;

export interface FilesPlan {
  keys: string[];
  exportKeys: string[];
  artifacts: number;
}

export type ExportView = Pick<DataExport, "id" | "status" | "bytes" | "createdAt" | "expiresAt">;

const toView = ({ id, status, bytes, createdAt, expiresAt }: ExportView): ExportView => ({
  id,
  status,
  bytes,
  createdAt,
  expiresAt,
});

export type DeleteScope =
  | { kind: "all" }
  | { kind: "module"; slug: string }
  | { kind: "period"; before: Date };

/** dangerous actions, the controller asks for a step-up (spec 11.7) */
@Injectable()
export class DataService implements OnApplicationShutdown {
  private readonly pool: Pool;

  constructor(
    @Inject(DATA_DATABASE_URL) databaseUrl: string,
    @InjectPrisma() private readonly prisma: Database,
    private readonly artifacts: ArtifactService,
    @Inject(ARTIFACT_STORAGE) private readonly storage: ArtifactStorage,
    private readonly drafts: ModuleDrafts,
    @Inject(DATA_DIR) private readonly dataDir: string,
  ) {
    this.pool = new Pool({ connectionString: databaseUrl, max: 2 });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pool.end();
  }

  /** returns the queued or running export if there is one */
  async requestExport(): Promise<ExportView> {
    const busy = await this.prisma.dataExport.findFirst({
      where: { status: { in: ["queued", "running"] } },
    });
    return toView(
      busy ?? (await this.prisma.dataExport.create({ data: { userId: RequestContext.userId() } })),
    );
  }

  async exports(): Promise<ExportView[]> {
    const rows = await this.prisma.dataExport.findMany({
      orderBy: { createdAt: "desc" },
      take: EXPORTS_SHOWN,
    });
    return rows.map(toView);
  }

  /** another owner's, unfinished and expired exports are all "not found" */
  async exportFile(
    id: string,
    now: Date = new Date(),
  ): Promise<{ bytes: Uint8Array; day: string }> {
    const row = await this.prisma.dataExport.findFirst({
      where: { id, status: "ready", expiresAt: { gt: now } },
    });
    const bytes = row && (await this.storage.get(exportKey(row.userId, row.id)));
    if (!row || !bytes) throw new AppError(CommonErrors.NOT_FOUND);
    return { bytes, day: row.createdAt.toISOString().slice(0, 10) };
  }

  private async removeExports(): Promise<number> {
    const rows = await this.prisma.dataExport.findMany({ select: { id: true, userId: true } });
    for (const row of rows) await this.storage.delete(exportKey(row.userId, row.id));
    return (await this.prisma.dataExport.deleteMany({})).count;
  }

  /** the account, provider settings and module settings stay, secrets of modules go */
  async deleteData(scope: DeleteScope): Promise<Counts> {
    const userId = RequestContext.userId();
    const counts: Counts = {};
    await inUserTransaction(this.pool, userId, async (client) => {
      if (scope.kind === "all") {
        await deleteEverything(client, userId, counts);
        if (RequestContext.current()?.administrator) await deleteInstanceRows(client, counts);
      } else if (scope.kind === "period") await deleteBefore(client, userId, scope.before, counts);
      if (scope.kind === "module") await deleteOwnedByModule(client, userId, scope.slug, counts);
      if (scope.kind !== "period") {
        // every schema there is: one kept after its package was removed holds rows of the person too
        const schemas =
          scope.kind === "module" ? [schemaName(scope.slug)] : await moduleSchemas(this.pool);
        await deleteModuleRows(client, this.pool, userId, schemas, counts);
      }
    });
    // grants on what went away go with it; what the account wrote into another's list stays that person's
    if (scope.kind === "all")
      counts["share_grant"] = await endShares(
        this.prisma,
        { accountId: userId },
        { received: true },
      );
    else if (scope.kind === "module")
      counts["share_grant"] = await endShares(this.prisma, {
        accountId: userId,
        space: scope.slug,
      });
    if (scope.kind === "all") Object.assign(counts, await this.eraseFiles(userId));
    return counts;
  }

  /** what the files of an account are called in the store, read before its rows go and deleted after they did */
  async planFilesOf(userId: string): Promise<FilesPlan> {
    return runAsUser(userId, { type: "system" }, async () => {
      const versions = await this.prisma.artifactVersion.findMany({
        select: { storageKey: true },
      });
      const exports = await this.prisma.dataExport.findMany({ select: { id: true, userId: true } });
      return {
        keys: versions.map((row) => row.storageKey).filter((key) => !key.startsWith("inline/")),
        exportKeys: exports.map((row) => exportKey(row.userId, row.id)),
        artifacts: await this.prisma.artifact.count({ where: { deletedAt: null } }),
      };
    });
  }

  /** the bytes, folders and archives of an account once its rows are gone; absent is fine */
  async eraseFilesPlanned(userId: string, plan: FilesPlan): Promise<Counts> {
    for (const key of [...plan.keys, ...plan.exportKeys]) await this.storage.delete(key);
    return {
      artifact: plan.artifacts,
      module_source: await this.drafts.discardAll(userId),
      extension_folder: await discardExtensionFiles(this.dataDir, userId),
      data_export: plan.exportKeys.length,
    };
  }

  private async eraseFiles(userId: string): Promise<Counts> {
    const counts: Counts = {};
    // files go through the service so that the bytes in the store go with the rows
    const versions = await this.prisma.artifactVersion.findMany({ select: { storageKey: true } });
    const ids = (await this.prisma.artifact.findMany({ select: { id: true } })).map(
      (row) => row.id,
    );
    await this.artifacts.trash(ids);
    counts["artifact"] = await this.artifacts.emptyTrash();
    // a key the service did not reach (a version kept apart from its file) is deleted by name, absent is fine
    for (const { storageKey } of versions)
      if (!storageKey.startsWith("inline/")) await this.storage.delete(storageKey);
    counts["module_source"] = await this.drafts.discardAll(userId);
    counts["extension_folder"] = await discardExtensionFiles(this.dataDir, userId);
    // an archive built earlier holds everything that was just deleted
    counts["data_export"] = await this.removeExports();
    return counts;
  }
}
