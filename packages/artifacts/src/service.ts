import {
  AppError,
  CommonErrors,
  type Database,
  readStorageUsage,
  requireFileSize,
  RequestContext,
  storageQuota,
  withStorageRoom,
} from "@mosaic/core";
import type { Artifact, ArtifactVersion } from "@mosaic/db";
import { zipSync } from "fflate";
import { ArtifactErrors } from "./errors.ts";
import { defaultMime, downloadName } from "./kinds.ts";
import { listArtifacts, originsOf, type Paging } from "./listing.ts";
import { dropObjects, removeForGood, writeVersion } from "./objects.ts";
import { attachToProjectOf } from "./project-files.ts";
import { artifactView, cleanTags, currentOf, LIBRARY, versionView } from "./rows.ts";
import type { ArtifactStorage } from "./storage.ts";
import { sweepArtifacts } from "./sweep.ts";
import {
  type ArtifactFilters,
  type ArtifactPage,
  type ArtifactServiceOptions,
  type ArtifactUsage,
  type ArtifactView,
  MAX_ARTIFACT_BYTES,
  type NewArtifact,
  type NewVersion,
  type VersionView,
} from "./types.ts";

const toBytes = (content: string | Uint8Array): Uint8Array =>
  typeof content === "string" ? new TextEncoder().encode(content) : content;

/** must run inside a user context, the scoped client turns a foreign id into a 404 */
export class ArtifactService {
  private readonly prisma: Database;
  private readonly storage: ArtifactStorage;
  private readonly quotaBytes: number;
  private readonly maxBytes: number;

  constructor(options: ArtifactServiceOptions) {
    this.prisma = options.prisma;
    this.storage = options.storage;
    this.quotaBytes = options.quotaBytes;
    this.maxBytes = options.maxBytes ?? MAX_ARTIFACT_BYTES;
  }

  async create(input: NewArtifact): Promise<ArtifactView> {
    const bytes = toBytes(input.content);
    const mime = input.mime ?? defaultMime(input.kind);
    return this.withRoom(bytes.byteLength, () => this.store(input, bytes, mime));
  }

  private async store(input: NewArtifact, bytes: Uint8Array, mime: string): Promise<ArtifactView> {
    const userId = RequestContext.userId();
    const stored: string[] = [];
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.artifact.create({
          data: {
            userId,
            kind: input.kind,
            title: input.title,
            mime,
            language: input.language ?? null,
            source: input.source,
            sourceRef: input.sourceRef ?? null,
            conversationId: input.conversationId ?? null,
            messageId: input.messageId ?? null,
            jobRunId: input.jobRunId ?? null,
            moduleId: input.moduleId ?? null,
            tags: cleanTags(input.tags),
          },
        });
        const written = await writeVersion(tx, this.storage, {
          row,
          n: 1,
          bytes,
          mime,
          createdBy: input.createdBy,
          note: input.note,
          stored,
        });
        // an upload of the owner joins the project only once a message carries it, an unsent one does not
        if (input.conversationId !== undefined && input.source !== "owner")
          await attachToProjectOf(tx, input.conversationId, [row.id]);
        return artifactView(
          await tx.artifact.update({
            where: { id: row.id },
            data: currentOf(written, input.title),
          }),
        );
      });
    } catch (error: unknown) {
      await this.dropObjects(stored);
      throw error;
    }
  }

  /** old versions stay until the sweep collapses them */
  async addVersion(id: string, input: NewVersion): Promise<ArtifactView> {
    const bytes = toBytes(input.content);
    return this.withRoom(bytes.byteLength, () => this.storeVersion(id, input, bytes));
  }

  private async storeVersion(
    id: string,
    input: NewVersion,
    bytes: Uint8Array,
  ): Promise<ArtifactView> {
    const stored: string[] = [];
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.artifact.findFirst({ where: { id, deletedAt: null, ...LIBRARY } });
        if (!row) throw new AppError(CommonErrors.NOT_FOUND);
        const mime = input.mime ?? row.mime;
        const title = input.title ?? row.title;
        const written = await writeVersion(tx, this.storage, {
          row,
          n: row.currentN + 1,
          bytes,
          mime,
          createdBy: input.createdBy,
          note: input.note,
          stored,
        });
        return artifactView(
          await tx.artifact.update({ where: { id }, data: { ...currentOf(written, title), mime } }),
        );
      });
    } catch (error: unknown) {
      await this.dropObjects(stored);
      throw error;
    }
  }

  /** restoring makes a new version, history is never rewritten */
  async restoreVersion(id: string, n: number, createdBy: string): Promise<ArtifactView> {
    const { version, bytes, artifact } = await this.bytesOf(id, n);
    return this.addVersion(id, {
      content: bytes,
      mime: artifact.mime,
      createdBy,
      note: `restored from v${version.n}`,
    });
  }

  async get(id: string, options: { trashed?: boolean } = {}): Promise<ArtifactView> {
    return artifactView(await this.need(id, options.trashed === true));
  }

  /** `text` is null for a binary */
  async read(
    id: string,
    n?: number,
  ): Promise<{ artifact: ArtifactView; version: VersionView; text: string | null }> {
    const row = await this.need(id, true);
    const version = await this.versionRow(row, n);
    return {
      artifact: artifactView(row),
      version: versionView(version),
      text: version.textContent,
    };
  }

  async readBytes(
    id: string,
    n?: number,
  ): Promise<{
    artifact: ArtifactView;
    version: VersionView;
    bytes: Uint8Array;
    fileName: string;
  }> {
    const { artifact, version, bytes } = await this.bytesOf(id, n);
    return {
      artifact: artifactView(artifact),
      version: versionView(version),
      bytes,
      fileName: downloadName(artifactView(artifact), n === undefined ? undefined : version.n),
    };
  }

  async versions(id: string): Promise<VersionView[]> {
    await this.need(id, true);
    const rows = await this.prisma.artifactVersion.findMany({
      where: { artifactId: id },
      orderBy: { n: "desc" },
    });
    return rows.map(versionView);
  }

  list(filters: ArtifactFilters, paging: Paging): Promise<ArtifactPage> {
    return listArtifacts(this.prisma, filters, paging);
  }

  async update(
    id: string,
    patch: {
      title?: string | undefined;
      tags?: readonly string[] | undefined;
      pinned?: boolean | undefined;
    },
  ): Promise<ArtifactView> {
    const row = await this.need(id, false);
    const text = row.searchText.slice(row.title.length);
    return artifactView(
      await this.prisma.artifact.update({
        where: { id },
        data: {
          ...(patch.title !== undefined && {
            title: patch.title,
            searchText: `${patch.title}${text}`,
          }),
          ...(patch.tags !== undefined && { tags: cleanTags(patch.tags) }),
          ...(patch.pinned !== undefined && { pinned: patch.pinned }),
        },
      }),
    );
  }

  /** returns how many artifacts were touched */
  async tag(
    ids: readonly string[],
    change: { add: readonly string[]; remove: readonly string[] },
  ): Promise<number> {
    const rows = await this.prisma.artifact.findMany({
      where: { id: { in: [...ids] }, ...LIBRARY },
    });
    const removed = new Set(change.remove);
    await Promise.all(
      rows.map((row) =>
        this.prisma.artifact.update({
          where: { id: row.id },
          data: {
            tags: cleanTags([...row.tags.filter((tag) => !removed.has(tag)), ...change.add]),
          },
        }),
      ),
    );
    return rows.length;
  }

  async setPinned(ids: readonly string[], pinned: boolean): Promise<number> {
    const result = await this.prisma.artifact.updateMany({
      where: { id: { in: [...ids] }, deletedAt: null, ...LIBRARY },
      data: { pinned },
    });
    return result.count;
  }

  async trash(ids: readonly string[]): Promise<number> {
    const result = await this.prisma.artifact.updateMany({
      where: { id: { in: [...ids] }, deletedAt: null, ...LIBRARY },
      data: { deletedAt: new Date() },
    });
    return result.count;
  }

  async restore(ids: readonly string[]): Promise<number> {
    const result = await this.prisma.artifact.updateMany({
      where: { id: { in: [...ids] }, deletedAt: { not: null }, ...LIBRARY },
      data: { deletedAt: null },
    });
    return result.count;
  }

  /** only the trash can be removed for good */
  async purge(ids: readonly string[]): Promise<number> {
    const rows = await this.prisma.artifact.findMany({
      where: { id: { in: [...ids] }, deletedAt: { not: null }, ...LIBRARY },
      select: { id: true },
    });
    return this.removeForGood(rows.map((row) => row.id));
  }

  async emptyTrash(): Promise<number> {
    const rows = await this.prisma.artifact.findMany({
      where: { deletedAt: { not: null }, ...LIBRARY },
      select: { id: true },
    });
    return this.removeForGood(rows.map((row) => row.id));
  }

  origins(trashed: boolean): Promise<{ modules: string[]; conversationIds: string[] }> {
    return originsOf(this.prisma, trashed);
  }

  async usage(): Promise<ArtifactUsage> {
    const userId = RequestContext.userId();
    const [usedBytes, account, quota, artifacts, trashed] = await Promise.all([
      this.storedBytes(),
      readStorageUsage(this.prisma, userId),
      storageQuota(this.prisma, userId, this.quotaBytes),
      this.prisma.artifact.count({ where: { deletedAt: null, ...LIBRARY } }),
      this.prisma.artifact.count({ where: { deletedAt: { not: null }, ...LIBRARY } }),
    ]);
    return {
      usedBytes,
      accountBytes: account.total,
      quotaBytes: quota ?? this.quotaBytes,
      artifacts,
      trashed,
    };
  }

  /** a zip is the only way to take a set out, there are no public links */
  async archive(ids: readonly string[]): Promise<Uint8Array> {
    const rows = await this.prisma.artifact.findMany({
      where: { id: { in: [...ids] }, deletedAt: null, ...LIBRARY },
      orderBy: { createdAt: "asc" },
    });
    const files: Record<string, Uint8Array> = {};
    for (const row of rows) {
      const version = await this.versionRow(row);
      const bytes = await this.storage.get(version.storageKey);
      if (!bytes) continue;
      const base = downloadName(artifactView(row));
      let name = base;
      for (let copy = 2; name in files; copy += 1) name = `${copy}-${base}`;
      files[name] = bytes;
    }
    return zipSync(files);
  }

  sweep(now: Date = new Date()): Promise<{ purged: number; collapsed: number }> {
    return sweepArtifacts(this.prisma, this.storage, now);
  }

  private async need(id: string, includeTrashed: boolean): Promise<Artifact> {
    const row = await this.prisma.artifact.findFirst({
      where: { id, ...LIBRARY, ...(includeTrashed ? {} : { deletedAt: null }) },
    });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    return row;
  }

  private async versionRow(row: Artifact, n?: number): Promise<ArtifactVersion> {
    const version = await this.prisma.artifactVersion.findFirst({
      where: { artifactId: row.id, n: n ?? row.currentN },
    });
    if (!version) throw new AppError(CommonErrors.NOT_FOUND);
    return version;
  }

  private async bytesOf(
    id: string,
    n?: number,
  ): Promise<{ artifact: Artifact; version: ArtifactVersion; bytes: Uint8Array }> {
    const artifact = await this.need(id, true);
    const version = await this.versionRow(artifact, n);
    const bytes = await this.storage.get(version.storageKey);
    if (!bytes) throw new AppError(CommonErrors.NOT_FOUND);
    return { artifact, version, bytes };
  }

  /** memory keeps no objects in the store */
  private async storedBytes(): Promise<number> {
    const sum = await this.prisma.artifactVersion.aggregate({
      where: { artifact: LIBRARY },
      _sum: { size: true },
    });
    return sum._sum.size ?? 0;
  }

  /** the trash counts toward the quota, it is still in the bucket */
  private async withRoom<Result>(size: number, write: () => Promise<Result>): Promise<Result> {
    if (size > this.maxBytes) throw new AppError(ArtifactErrors.ARTIFACT_TOO_LARGE);
    const userId = RequestContext.userId();
    await requireFileSize(this.prisma, userId, size);
    const installation = {
      quotaBytes: this.quotaBytes,
      full: ArtifactErrors.ARTIFACT_QUOTA_EXCEEDED,
    };
    return withStorageRoom(this.prisma, { userId, bytes: size, installation }, write);
  }

  private removeForGood(ids: readonly string[]): Promise<number> {
    return removeForGood(this.prisma, this.storage, ids);
  }

  private dropObjects(keys: readonly string[]): Promise<void> {
    return dropObjects(this.storage, keys);
  }
}
