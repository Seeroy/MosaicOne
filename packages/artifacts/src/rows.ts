import type { Artifact, ArtifactVersion, Prisma } from "@mosaic/db";
import { ArtifactKindSchema, ArtifactSourceSchema, isTextMime } from "./kinds.ts";
import type { ArtifactView, VersionView } from "./types.ts";

const MAX_TEXT_CHARS = 2_000_000;
const SEARCH_TEXT_CHARS = 100_000;
const MAX_TAGS = 10;
const SNIPPET_RADIUS = 80;

/** memory files are artifacts too, but only `MemoryFolder` reaches them (ADR-0029) */
export const LIBRARY = { memoryPath: null } as const;

export const cleanTags = (tags: readonly string[] | undefined): string[] =>
  [
    ...new Set((tags ?? []).map((tag) => tag.trim().slice(0, 40)).filter((tag) => tag !== "")),
  ].slice(0, MAX_TAGS);

export function snippetAround(text: string, query: string): string | null {
  const at = text.toLowerCase().indexOf(query.toLowerCase());
  if (at === -1) return null;
  const from = Math.max(0, at - SNIPPET_RADIUS);
  return text
    .slice(from, at + query.length + SNIPPET_RADIUS)
    .replaceAll(/\s+/g, " ")
    .trim();
}

export function artifactView(row: Artifact): ArtifactView {
  return {
    id: row.id,
    kind: ArtifactKindSchema.catch("file").parse(row.kind),
    title: row.title,
    mime: row.mime,
    language: row.language,
    source: ArtifactSourceSchema.catch("owner").parse(row.source),
    sourceRef: row.sourceRef,
    conversationId: row.conversationId,
    messageId: row.messageId,
    jobRunId: row.jobRunId,
    moduleId: row.moduleId,
    tags: row.tags,
    pinned: row.pinned,
    version: row.currentN,
    size: row.size,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export const versionView = (row: ArtifactVersion): VersionView => ({
  id: row.id,
  n: row.n,
  size: row.size,
  sha256: row.sha256,
  createdBy: row.createdBy,
  note: row.note,
  createdAt: row.createdAt,
});

export function currentOf(
  { version, text }: { version: ArtifactVersion; text: string | null },
  title: string,
): Prisma.ArtifactUpdateInput {
  return {
    title,
    currentVersionId: version.id,
    currentN: version.n,
    size: version.size,
    searchText: `${title}\n${(text ?? "").slice(0, SEARCH_TEXT_CHARS)}`,
  };
}

/** a huge text is kept in S3 only */
export function textOf(bytes: Uint8Array, mime: string): string | null {
  if (!isTextMime(mime)) return null;
  const text = new TextDecoder().decode(bytes);
  return text.length > MAX_TEXT_CHARS ? null : text;
}
