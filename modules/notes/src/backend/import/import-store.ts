import type { Kysely } from "kysely";
import type { ImportErrorCode, ImportSource, ImportStatus } from "../../import-codes.ts";
import { applyImport } from "./import-apply.ts";
import { COLUMNS, type ImportDb, type ImportRow, type PendingFile, toRow } from "./import-db.ts";
import { fileDone, nextFile } from "./import-files.ts";
import { readUpload } from "./import-read.ts";
import type { ParsedImport } from "./items.ts";

/** after this a queued import counts as lost: it no longer blocks a new one and can be removed */
const STALE_MS = 60 * 60 * 1000;
const staleBefore = (): Date => new Date(Date.now() - STALE_MS);
const HISTORY_KEPT = 5;
const SAMPLE = 8;

export function createImportStore(db: Kysely<ImportDb>) {
  const find = async (userId: string, id: string): Promise<ImportRow | null> => {
    const stored = await db
      .selectFrom("import_job")
      .select(COLUMNS)
      .where("user_id", "=", userId)
      .where("id", "=", id)
      .executeTakeFirst();
    return stored ? toRow(stored) : null;
  };

  /** Moves an import from one of the statuses to the next in one statement; null when it was somewhere else */
  const move = async (
    userId: string,
    id: string,
    from: readonly ImportStatus[],
    to: ImportStatus,
    errorCode: ImportErrorCode | null = null,
  ): Promise<ImportRow | null> => {
    const stored = await db
      .updateTable("import_job")
      .set({ status: to, error_code: errorCode, updated_at: new Date() })
      .where("user_id", "=", userId)
      .where("id", "=", id)
      .where("status", "in", from)
      .returning(COLUMNS)
      .executeTakeFirst();
    return stored ? toRow(stored) : null;
  };

  return {
    find,
    move,

    async list(userId: string): Promise<ImportRow[]> {
      const rows = await db
        .selectFrom("import_job")
        .select(COLUMNS)
        .where("user_id", "=", userId)
        .orderBy("created_at", "desc")
        .limit(HISTORY_KEPT)
        .execute();
      return rows.map(toRow);
    },

    /** A new upload replaces whatever the owner left unfinished; null while another one is being worked on */
    async create(
      userId: string,
      input: { source: ImportSource; fileName: string; bytes: number; chunks: number },
    ): Promise<ImportRow | null> {
      return db.transaction().execute(async (tx) => {
        const busy = await tx
          .selectFrom("import_job")
          .select("id")
          .where("user_id", "=", userId)
          .where("status", "in", ["queued", "applying"])
          .where("updated_at", ">", staleBefore())
          .executeTakeFirst();
        if (busy) return null;
        await tx
          .deleteFrom("import_job")
          .where("user_id", "=", userId)
          .where("status", "!=", "done")
          .execute();
        const stored = await tx
          .insertInto("import_job")
          .values({
            user_id: userId,
            source: input.source,
            file_name: input.fileName,
            bytes: input.bytes,
            chunks: input.chunks,
            error_code: null,
          })
          .returning(COLUMNS)
          .executeTakeFirstOrThrow();
        await tx
          .deleteFrom("import_job")
          .where("user_id", "=", userId)
          .where("id", "not in", (eb) =>
            eb
              .selectFrom("import_job")
              .select("id")
              .where("user_id", "=", userId)
              .orderBy("created_at", "desc")
              .limit(HISTORY_KEPT),
          )
          .execute();
        return toRow(stored);
      });
    },

    async putChunk(importId: string, n: number, data: Uint8Array): Promise<void> {
      await db
        .insertInto("import_chunk")
        .values({ import_id: importId, n, data })
        .onConflict((conflict) => conflict.columns(["import_id", "n"]).doUpdateSet({ data }))
        .execute();
    },

    async uploadedBytes(importId: string): Promise<{ chunks: number; bytes: number }> {
      const sum = await db
        .selectFrom("import_chunk")
        .select((eb) => [
          eb.fn.countAll().as("chunks"),
          eb.fn.sum(eb.fn<number>("octet_length", ["data"])).as("bytes"),
        ])
        .where("import_id", "=", importId)
        .executeTakeFirstOrThrow();
      // Postgres answers a count and a sum as bigint, which arrives as text
      return { chunks: Number(sum.chunks), bytes: Number(sum.bytes ?? 0) };
    },

    /** Reads the uploaded file into items; a job handed out twice does the work once */
    read: (
      userId: string,
      id: string,
      parse: (source: ImportSource, bytes: Uint8Array) => ParsedImport,
    ): Promise<void> => readUpload(db, userId, id, parse),

    /** The first of the notes the apply would add, newest first */
    async sample(userId: string, row: ImportRow): Promise<string[]> {
      const rows = await db
        .selectFrom("import_item")
        .select("title")
        .where("import_id", "=", row.id)
        .where(({ not, exists, selectFrom }) =>
          not(
            exists(
              selectFrom("imported_key")
                .select("note_id")
                .whereRef("imported_key.key", "=", "import_item.key")
                .where("imported_key.user_id", "=", userId)
                .where("imported_key.source", "=", row.source),
            ),
          ),
        )
        .orderBy("created_at", "desc")
        .orderBy("position")
        .limit(SAMPLE)
        .execute();
      return rows.map((item) => item.title);
    },

    apply: (userId: string, id: string): Promise<boolean> => applyImport(db, userId, id),
    nextFile: (importId: string): Promise<PendingFile | null> => nextFile(db, importId),
    fileDone: (importId: string, file: PendingFile, artifactId: string | null): Promise<void> =>
      fileDone(db, importId, file, artifactId),

    /** The import is over; null when it was not being applied */
    async finish(userId: string, id: string): Promise<ImportRow | null> {
      return move(userId, id, ["applying"], "done");
    },

    /** Removes an import that is not being worked on */
    async remove(userId: string, id: string): Promise<boolean> {
      const result = await db
        .deleteFrom("import_job")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .where((eb) =>
          eb.or([
            eb("status", "not in", ["queued", "applying"]),
            eb("updated_at", "<=", staleBefore()),
          ]),
        )
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },
  };
}
