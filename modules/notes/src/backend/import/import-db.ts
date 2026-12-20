import type { Generated, Selectable } from "kysely";
import type { ImportSource, ImportStatus } from "../../import-codes.ts";
import type { NotesDb } from "../notes-store.ts";

export interface ImportDb extends NotesDb {
  import_job: {
    id: Generated<string>;
    user_id: string;
    source: ImportSource;
    file_name: string;
    bytes: number;
    chunks: number;
    status: Generated<ImportStatus>;
    error_code: string | null;
    found: Generated<number>;
    known: Generated<number>;
    created: Generated<number>;
    trashed: Generated<number>;
    empty: Generated<number>;
    attachments: Generated<number>;
    broken: Generated<number>;
    lost: Generated<number>;
    attached: Generated<number>;
    unsaved: Generated<number>;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
  };
  import_file: {
    import_id: string;
    key: string;
    position: number;
    name: string;
    data: Uint8Array;
    note_id: string | null;
  };
  import_chunk: { import_id: string; n: number; data: Uint8Array };
  import_item: {
    import_id: string;
    position: number;
    key: string;
    title: string;
    body: string;
    pinned: boolean;
    archived: boolean;
    created_at: Date;
    updated_at: Date;
  };
  imported_key: {
    user_id: string;
    source: ImportSource;
    key: string;
    note_id: string;
    created_at: Generated<Date>;
  };
}

export interface ImportRow {
  id: string;
  source: ImportSource;
  fileName: string;
  bytes: number;
  chunks: number;
  status: ImportStatus;
  errorCode: string | null;
  found: number;
  known: number;
  created: number;
  trashed: number;
  empty: number;
  attachments: number;
  broken: number;
  lost: number;
  attached: number;
  unsaved: number;
  createdAt: Date;
}

/** A file of an applied import that still has to reach the library */
export interface PendingFile {
  key: string;
  position: number;
  name: string;
  data: Uint8Array;
  noteId: string;
}

export const COLUMNS = [
  "id",
  "source",
  "file_name",
  "bytes",
  "chunks",
  "status",
  "error_code",
  "found",
  "known",
  "created",
  "trashed",
  "empty",
  "attachments",
  "broken",
  "lost",
  "attached",
  "unsaved",
  "created_at",
] as const;

type Stored = Pick<Selectable<ImportDb["import_job"]>, (typeof COLUMNS)[number]>;

export const toRow = (stored: Stored): ImportRow => ({
  id: stored.id,
  source: stored.source,
  fileName: stored.file_name,
  bytes: stored.bytes,
  chunks: stored.chunks,
  status: stored.status,
  errorCode: stored.error_code,
  found: stored.found,
  known: stored.known,
  created: stored.created,
  trashed: stored.trashed,
  empty: stored.empty,
  attachments: stored.attachments,
  broken: stored.broken,
  lost: stored.lost,
  attached: stored.attached,
  unsaved: stored.unsaved,
  createdAt: stored.created_at,
});

const BATCH = 500;

export const batches = <T>(items: readonly T[]): T[][] =>
  Array.from({ length: Math.ceil(items.length / BATCH) }, (_, index) =>
    items.slice(index * BATCH, (index + 1) * BATCH),
  );
