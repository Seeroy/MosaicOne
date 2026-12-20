import { createHash, randomUUID } from "node:crypto";
import { type Database, RequestContext, type Transaction, withStorageRoom } from "@mosaic/core";
import type { Artifact } from "@mosaic/db";

const SUMMARY_CHARS = 120;
const SNIPPET_RADIUS = 80;
const MAX_SEARCH_RESULTS = 20;
const MARKDOWN = "text/markdown";

/** memory text lives in Postgres only, so its versions have no object in the store (ADR-0029) */
const INLINE_PREFIX = "inline/";

/** these go into every prompt from the moment they appear, unless the writer says otherwise (spec 6.7) */
const IN_CONTEXT_BY_DEFAULT: ReadonlySet<string> = new Set([
  "about-me.md",
  "preferences.md",
  "routines.md",
]);

export interface MemoryFileEntry {
  path: string;
  /** the first non-empty line, shown in the table of contents */
  summary: string;
  alwaysInContext: boolean;
  size: number;
}

export interface MemoryVersion {
  id: string;
  content: string;
  /** `owner`, `restore`, `agent:run:<id>` or `module:<slug>` */
  source: string;
  createdAt: Date;
}

export interface MemoryWrite {
  created: boolean;
  previousVersionId: string | null;
  versionId: string;
}

export interface MemoryChange {
  path: string;
  author: "agent" | "module" | "owner" | "restore";
  /** the change that took the file away */
  removed: boolean;
  createdAt: Date;
}

export interface MemoryFileHistory {
  path: string;
  content: string;
  alwaysInContext: boolean;
  updatedAt: Date;
  /** newest first, the first is the current text */
  versions: MemoryVersion[];
}

const summaryOf = (content: string): string => {
  const line = content.split("\n").find((candidate) => candidate.trim() !== "") ?? "";
  return line
    .replace(/^#+\s*/, "")
    .trim()
    .slice(0, SUMMARY_CHARS);
};

function snippetAround(content: string, query: string): string {
  const at = content.toLowerCase().indexOf(query.toLowerCase());
  if (at === -1) return summaryOf(content);
  const from = Math.max(0, at - SNIPPET_RADIUS);
  return content
    .slice(from, at + query.length + SNIPPET_RADIUS)
    .replaceAll("\n", " ")
    .trim();
}

const authorOf = (source: string): "agent" | "module" | "owner" =>
  source.startsWith("agent") ? "agent" : source.startsWith("module") ? "module" : "owner";

const changedBy = (source: string): MemoryChange["author"] =>
  source === "restore" ? "restore" : authorOf(source);

// the search column is the path and the current text, so the text needs no second query
const contentOf = (row: Pick<Artifact, "searchText" | "title">): string =>
  row.searchText.slice(row.title.length + 1);

const infoOf = (row: Artifact): MemoryFileEntry => {
  const content = contentOf(row);
  return {
    path: row.title,
    summary: summaryOf(content),
    alwaysInContext: row.alwaysInContext,
    size: content.length,
  };
};

/** documents of the Memory collection; the library hides them, so only the memory rights reach them (ADR-0029) */
export class MemoryFolder {
  constructor(private readonly prisma: Database) {}

  async list(): Promise<MemoryFileEntry[]> {
    return (await this.live()).map(infoOf).toSorted((a, b) => a.path.localeCompare(b.path));
  }

  async read(
    path: string,
  ): Promise<{ path: string; content: string; alwaysInContext: boolean } | null> {
    const row = await this.find(path);
    return row ? { path, content: contentOf(row), alwaysInContext: row.alwaysInContext } : null;
  }

  async search(query: string): Promise<Array<{ path: string; snippet: string }>> {
    const rows = await this.prisma.artifact.findMany({
      where: {
        memoryPath: { not: null },
        deletedAt: null,
        searchText: { contains: query, mode: "insensitive" },
      },
      orderBy: { title: "asc" },
      take: MAX_SEARCH_RESULTS,
    });
    return rows.map((row) => ({ path: row.title, snippet: snippetAround(contentOf(row), query) }));
  }

  /** newest versions first */
  async history(path: string, limit: number): Promise<MemoryFileHistory | null> {
    const row = await this.find(path);
    if (!row) return null;
    const versions = await this.prisma.artifactVersion.findMany({
      where: { artifactId: row.id },
      orderBy: { n: "desc" },
      take: limit,
    });
    return {
      path,
      content: contentOf(row),
      alwaysInContext: row.alwaysInContext,
      updatedAt: row.updatedAt,
      versions: versions.map((version) => ({
        id: version.id,
        content: version.textContent ?? "",
        source: version.createdBy,
        createdAt: version.createdAt,
      })),
    };
  }

  /** The text one version of a live file had; null for a foreign file or version */
  async versionText(path: string, versionId: string): Promise<string | null> {
    const row = await this.find(path);
    if (!row) return null;
    const version = await this.prisma.artifactVersion.findFirst({
      where: { id: versionId, artifactId: row.id },
    });
    return version?.textContent ?? null;
  }

  /** newest first, over all files, the deleted ones included */
  async recentChanges(limit: number): Promise<MemoryChange[]> {
    const rows = await this.prisma.artifactVersion.findMany({
      where: { artifact: { memoryPath: { not: null } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      select: {
        id: true,
        createdBy: true,
        createdAt: true,
        artifact: { select: { title: true, deletedAt: true, currentVersionId: true } },
      },
    });
    return rows.map((row) => ({
      path: row.artifact.title,
      author: changedBy(row.createdBy),
      removed: row.artifact.deletedAt !== null && row.artifact.currentVersionId === row.id,
      createdAt: row.createdAt,
    }));
  }

  /** The texts of versions of one path, also of a file deleted since; null for a foreign version */
  async pastText(path: string, versionId: string): Promise<string | null> {
    const version = await this.prisma.artifactVersion.findFirst({
      where: { id: versionId, artifact: { memoryPath: path } },
      select: { textContent: true },
    });
    return version ? (version.textContent ?? "") : null;
  }

  /** a deleted file at the same path is revived with its history */
  async write(
    path: string,
    content: string,
    options: { source: string; alwaysInContext?: boolean | undefined },
  ): Promise<MemoryWrite> {
    const userId = RequestContext.userId();
    // every version keeps the whole text; removing and undoing are never refused for room
    const bytes = Buffer.byteLength(content);
    return withStorageRoom(this.prisma, { userId, bytes }, () =>
      this.save(userId, path, content, options),
    );
  }

  private save(
    userId: string,
    path: string,
    content: string,
    options: { source: string; alwaysInContext?: boolean | undefined },
  ): Promise<MemoryWrite> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.artifact.findFirst({ where: { memoryPath: path } });
      const live = existing !== null && existing.deletedAt === null;
      const alwaysInContext =
        options.alwaysInContext ??
        (existing === null && IN_CONTEXT_BY_DEFAULT.has(path) ? true : undefined);
      const id =
        existing?.id ??
        (
          await tx.artifact.create({
            data: {
              userId,
              kind: "document",
              title: path,
              memoryPath: path,
              mime: MARKDOWN,
              source: authorOf(options.source),
            },
            select: { id: true },
          })
        ).id;
      const written = await this.append(tx, id, path, content, options.source, {
        ...(alwaysInContext !== undefined && { alwaysInContext }),
      });
      return {
        created: !live,
        previousVersionId: live ? written.previousVersionId : null,
        versionId: written.versionId,
      };
    });
  }

  /** Puts a file back as it was: a version's text, or removes it when the write created it */
  async restore(path: string, versionId: string | null): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.artifact.findFirst({ where: { memoryPath: path } });
      if (!row) return;
      if (versionId === null) {
        await tx.artifact.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
        return;
      }
      const version = await tx.artifactVersion.findFirst({
        where: { id: versionId, artifactId: row.id },
      });
      if (!version) return;
      await this.append(tx, row.id, path, version.textContent ?? "", "restore", {});
    });
  }

  /** Soft delete: the versions stay, and a new file at the same path continues the history */
  async remove(path: string, source: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.artifact.findFirst({ where: { memoryPath: path, deletedAt: null } });
      if (!row) return false;
      await this.append(tx, row.id, path, contentOf(row), source, {});
      await tx.artifact.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
      return true;
    });
  }

  /** newest first and cut to the prompt budget */
  async forPrompt(budgetChars: number): Promise<{
    always: Array<{ path: string; content: string }>;
    toc: MemoryFileEntry[];
  }> {
    let left = budgetChars;
    const always: Array<{ path: string; content: string }> = [];
    const toc: MemoryFileEntry[] = [];
    for (const row of await this.live()) {
      if (row.alwaysInContext && left > 0) {
        const content = contentOf(row).slice(0, left);
        left -= content.length;
        always.push({ path: row.title, content });
      } else {
        toc.push(infoOf(row));
      }
    }
    return { always, toc: toc.toSorted((a, b) => a.path.localeCompare(b.path)) };
  }

  /** Every live file with its text, for the export of the owner's data */
  async files(): Promise<Array<{ path: string; content: string }>> {
    return (await this.live()).map((row) => ({ path: row.title, content: contentOf(row) }));
  }

  private live(): Promise<Artifact[]> {
    return this.prisma.artifact.findMany({
      where: { memoryPath: { not: null }, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    });
  }

  private find(path: string): Promise<Artifact | null> {
    return this.prisma.artifact.findFirst({ where: { memoryPath: path, deletedAt: null } });
  }

  private async append(
    tx: Transaction,
    artifactId: string,
    path: string,
    content: string,
    source: string,
    change: { alwaysInContext?: boolean },
  ): Promise<{ versionId: string; previousVersionId: string | null }> {
    // the increment locks the row, so two writers get two numbers
    const row = await tx.artifact.update({
      where: { id: artifactId },
      data: { currentN: { increment: 1 }, deletedAt: null, ...change },
    });
    const bytes = new TextEncoder().encode(content);
    const version = await tx.artifactVersion.create({
      data: {
        userId: row.userId,
        artifactId,
        n: row.currentN,
        storageKey: `${INLINE_PREFIX}${randomUUID()}`,
        size: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        textContent: content,
        createdBy: source,
      },
      select: { id: true },
    });
    await tx.artifact.update({
      where: { id: artifactId },
      data: {
        currentVersionId: version.id,
        size: bytes.byteLength,
        searchText: `${path}\n${content}`,
      },
    });
    return { versionId: version.id, previousVersionId: row.currentVersionId };
  }
}
