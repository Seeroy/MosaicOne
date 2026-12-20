import type { Kysely } from "kysely";
import type { ImportErrorCode, ImportSource } from "../../import-codes.ts";
import { batches, type ImportDb } from "./import-db.ts";
import type { ImportItem, ParsedImport } from "./items.ts";
import { ImportProblem } from "./problem.ts";

async function refuse(tx: Kysely<ImportDb>, id: string, code: ImportErrorCode): Promise<void> {
  await tx
    .updateTable("import_job")
    .set({ status: "failed", error_code: code, updated_at: new Date() })
    .where("id", "=", id)
    .execute();
  await tx.deleteFrom("import_chunk").where("import_id", "=", id).execute();
}

async function keepItems(tx: Kysely<ImportDb>, id: string, parsed: ParsedImport): Promise<void> {
  const rows = parsed.items.map((item: ImportItem, position) => ({
    import_id: id,
    position,
    key: item.key,
    title: item.title,
    body: item.body,
    pinned: item.pinned,
    archived: item.archived,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }));
  for (const batch of batches(rows)) await tx.insertInto("import_item").values(batch).execute();
  // one by one: a statement must not carry hundreds of megabytes
  for (const item of parsed.items) {
    for (const [position, file] of item.files.entries()) {
      await tx
        .insertInto("import_file")
        .values({ import_id: id, key: item.key, position, ...file, note_id: null })
        .execute();
    }
  }
}

/** the row stays locked, so a job handed out twice does the work once */
export async function readUpload(
  db: Kysely<ImportDb>,
  userId: string,
  id: string,
  parse: (source: ImportSource, bytes: Uint8Array) => ParsedImport,
): Promise<void> {
  await db.transaction().execute(async (tx) => {
    const job = await tx
      .selectFrom("import_job")
      .select(["source", "status"])
      .where("user_id", "=", userId)
      .where("id", "=", id)
      .forUpdate()
      .executeTakeFirst();
    if (job?.status !== "queued") return;
    const chunks = await tx
      .selectFrom("import_chunk")
      .select("data")
      .where("import_id", "=", id)
      .orderBy("n")
      .execute();
    let parsed: ParsedImport;
    try {
      parsed = parse(job.source, Buffer.concat(chunks.map((chunk) => chunk.data)));
    } catch (error: unknown) {
      if (!(error instanceof ImportProblem)) throw error;
      await refuse(tx, id, error.code);
      return;
    }
    await keepItems(tx, id, parsed);
    const known = await tx
      .selectFrom("import_item")
      .innerJoin("imported_key", (join) =>
        join
          .onRef("imported_key.key", "=", "import_item.key")
          .on("imported_key.user_id", "=", userId)
          .on("imported_key.source", "=", job.source),
      )
      .select((eb) => eb.fn.countAll().as("count"))
      .where("import_item.import_id", "=", id)
      .executeTakeFirstOrThrow();
    await tx
      .updateTable("import_job")
      .set({
        status: "ready",
        found: parsed.items.length,
        known: Number(known.count),
        trashed: parsed.trashed,
        empty: parsed.empty,
        attachments: parsed.attachments,
        broken: parsed.broken,
        lost: parsed.lost,
        updated_at: new Date(),
      })
      .where("id", "=", id)
      .execute();
    await tx.deleteFrom("import_chunk").where("import_id", "=", id).execute();
  });
}
