import type { Kysely, Selectable } from "kysely";
import type { ImportSource } from "../../import-codes.ts";
import { batches, type ImportDb } from "./import-db.ts";

/** Writes the notes of one batch that were never imported before; answers how many there were */
async function addNotes(
  tx: Kysely<ImportDb>,
  userId: string,
  id: string,
  source: ImportSource,
  batch: ReadonlyArray<Selectable<ImportDb["import_item"]>>,
): Promise<number> {
  const planned = batch.map((item) => ({ item, noteId: Bun.randomUUIDv7() }));
  // the ledger is written first: only what it did not hold yet becomes a note
  const fresh = await tx
    .insertInto("imported_key")
    .values(
      planned.map(({ item, noteId }) => ({
        user_id: userId,
        source,
        key: item.key,
        note_id: noteId,
      })),
    )
    .onConflict((conflict) => conflict.doNothing())
    .returning("note_id")
    .execute();
  const added = new Set(fresh.map((row) => row.note_id));
  const notes = planned
    .filter(({ noteId }) => added.has(noteId))
    .map(({ item, noteId }) => ({
      id: noteId,
      user_id: userId,
      title: item.title,
      body: item.body,
      pinned: item.pinned,
      archived_at: item.archived ? item.updated_at : null,
      created_at: item.created_at,
      updated_at: item.updated_at,
    }));
  if (notes.length > 0) await tx.insertInto("note").values(notes).execute();
  for (const { item, noteId } of planned.filter((entry) => added.has(entry.noteId))) {
    await tx
      .updateTable("import_file")
      .set({ note_id: noteId })
      .where("import_id", "=", id)
      .where("key", "=", item.key)
      .execute();
  }
  return notes.length;
}

/** all or nothing, items imported before are skipped, false when the import cannot be applied */
export async function applyImport(
  db: Kysely<ImportDb>,
  userId: string,
  id: string,
): Promise<boolean> {
  return db.transaction().execute(async (tx) => {
    const job = await tx
      .selectFrom("import_job")
      .select(["source", "status"])
      .where("user_id", "=", userId)
      .where("id", "=", id)
      .forUpdate()
      .executeTakeFirst();
    if (job?.status !== "applying") return false;
    const items = await tx
      .selectFrom("import_item")
      .selectAll()
      .where("import_id", "=", id)
      .orderBy("position")
      .execute();
    let created = 0;
    for (const batch of batches(items)) {
      created += await addNotes(tx, userId, id, job.source, batch);
    }
    await tx.deleteFrom("import_item").where("import_id", "=", id).execute();
    await tx
      .deleteFrom("import_file")
      .where("import_id", "=", id)
      .where("note_id", "is", null)
      .execute();
    // added to what a run that was cut short had already counted
    await tx
      .updateTable("import_job")
      .set((eb) => ({ created: eb("created", "+", created), updated_at: new Date() }))
      .where("id", "=", id)
      .execute();
    return true;
  });
}
