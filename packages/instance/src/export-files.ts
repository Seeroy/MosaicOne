import type { ArtifactService } from "@mosaic/artifacts";
import type { Database } from "@mosaic/core";
import type { ModuleExport } from "@mosaic/module-runtime";
import type { DataExportRequest } from "@mosaic/sdk";
import type { ModuleDrafts } from "@mosaic/studio";
import type { Pool } from "pg";

export interface ArchiveSources {
  prisma: Database;
  /** reads the module schemas, which Prisma does not know */
  pool: Pool;
  artifacts: ArtifactService;
  /** MODULES_DATA_DIR, where the files of the installed skills are */
  dataDir: string;
  /** the modules the agent wrote, installed or not */
  drafts: Pick<ModuleDrafts, "exportSources">;
  /** what the active modules add through `ctx.export` */
  modules: { collectExports(request: DataExportRequest): Promise<ModuleExport[]> };
}

export type ArchiveFiles = Record<string, Uint8Array>;

export const text = (value: string): Uint8Array => new TextEncoder().encode(value);

export const json = (value: unknown): Uint8Array => text(JSON.stringify(value, null, 2));

export const safeName = (value: string): string =>
  value
    .replaceAll(/[^\p{L}\p{N}._-]+/gu, "-")
    .replaceAll(/^-+|-+$/g, "")
    .slice(0, 60) || "untitled";
