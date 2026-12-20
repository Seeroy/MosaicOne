import type { Kysely } from "kysely";
import type { ImportDb, PendingFile } from "./import-db.ts";

export async function nextFile(
  db: Kysely<ImportDb>,
  importId: string,
): Promise<PendingFile | null> {
  const row = await db
    .selectFrom("import_file")
    .select(["key", "position", "name", "data", "note_id"])
    .where("import_id", "=", importId)
    .where("note_id", "is not", null)
    .orderBy("key")
    .orderBy("position")
    .limit(1)
    .executeTakeFirst();
  if (!row || row.note_id === null) return null;
  const { note_id: noteId, ...file } = row;
  return { ...file, noteId };
}

/** Closes one file: `artifactId` is where it went, null when the library did not take it */
export async function fileDone(
  db: Kysely<ImportDb>,
  importId: string,
  file: PendingFile,
  artifactId: string | null,
): Promise<void> {
  await db.transaction().execute(async (tx) => {
    // the owner may have deleted the note meanwhile: the file then stays in the library alone
    const note =
      artifactId === null
        ? undefined
        : await tx.selectFrom("note").select("id").where("id", "=", file.noteId).executeTakeFirst();
    if (note && artifactId !== null) {
      await tx
        .insertInto("note_attachment")
        .values({
          note_id: note.id,
          artifact_id: artifactId,
          name: file.name,
          position: file.position,
        })
        .execute();
    }
    await tx
      .deleteFrom("import_file")
      .where("import_id", "=", importId)
      .where("key", "=", file.key)
      .where("position", "=", file.position)
      .execute();
    const counted = artifactId === null ? "unsaved" : "attached";
    await tx
      .updateTable("import_job")
      .set((eb) => ({ [counted]: eb(counted, "+", 1), updated_at: new Date() }))
      .where("id", "=", importId)
      .execute();
  });
}
