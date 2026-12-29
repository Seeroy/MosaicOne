import type { Database } from "@mosaic/core";
import type { ArtifactKind, ArtifactSource } from "./kinds.ts";
import type { ArtifactStorage } from "./storage.ts";

/** a bigger file is a backup problem, not a library one */
export const MAX_ARTIFACT_BYTES = 25 * 1024 * 1024;
/** The trash keeps a deleted artifact this long (ADR-0016) */
export const TRASH_DAYS = 30;
/** Versions older than this are collapsed to the last ten, except for pinned artifacts */
export const COLLAPSE_AFTER_DAYS = 90;
export const KEPT_VERSIONS = 10;

export interface ArtifactView {
  id: string;
  kind: ArtifactKind;
  title: string;
  mime: string;
  language: string | null;
  source: ArtifactSource;
  sourceRef: string | null;
  conversationId: string | null;
  messageId: string | null;
  jobRunId: string | null;
  moduleId: string | null;
  tags: string[];
  pinned: boolean;
  /** the number of the latest version */
  version: number;
  size: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface VersionView {
  id: string;
  n: number;
  size: number;
  sha256: string;
  createdBy: string;
  note: string;
  createdAt: Date;
}

export interface NewArtifact {
  kind: ArtifactKind;
  title: string;
  content: string | Uint8Array;
  mime?: string | undefined;
  language?: string | undefined;
  source: ArtifactSource;
  sourceRef?: string | undefined;
  conversationId?: string | undefined;
  messageId?: string | undefined;
  jobRunId?: string | undefined;
  moduleId?: string | undefined;
  tags?: readonly string[] | undefined;
  /** who made version 1: `owner`, `agent:run:<id>`, `module:<slug>` */
  createdBy: string;
  note?: string | undefined;
}

export interface NewVersion {
  content: string | Uint8Array;
  mime?: string | undefined;
  title?: string | undefined;
  createdBy: string;
  note?: string | undefined;
}

/** Places whose files are left out of a list: modules by slug, files that came with a chat or with a job */
export interface ArtifactOrigins {
  modules: readonly string[];
  chats: boolean;
  jobs: boolean;
}

export interface ArtifactFilters {
  /** one artifact, to ask whether the other filters keep it */
  id?: string | undefined;
  without?: ArtifactOrigins | undefined;
  /** a piece of the title or of the text */
  q?: string | undefined;
  kind?: ArtifactKind | undefined;
  source?: ArtifactSource | undefined;
  moduleId?: string | undefined;
  conversationId?: string | undefined;
  /** the files of the knowledge base of a project */
  projectId?: string | undefined;
  tag?: string | undefined;
  pinned?: boolean | undefined;
  /** the trash instead of the library */
  trashed?: boolean | undefined;
  /** changed since this instant */
  from?: Date | undefined;
  to?: Date | undefined;
  /** added to the library within these instants */
  createdFrom?: Date | undefined;
  createdTo?: Date | undefined;
}

export type ArtifactSort = "updated" | "title" | "size";

export interface ArtifactPage {
  items: Array<ArtifactView & { snippet: string | null }>;
  total: number;
}

export interface ArtifactUsage {
  /** the files of the library with their versions and the trash */
  usedBytes: number;
  /** everything the account keeps, which is what its quota is measured against */
  accountBytes: number;
  quotaBytes: number;
  artifacts: number;
  trashed: number;
}

export interface ArtifactServiceOptions {
  prisma: Database;
  storage: ArtifactStorage;
  quotaBytes: number;
  maxBytes?: number | undefined;
}
