import type { Kysely } from "kysely";
import type { NotesDb } from "./notes-store.ts";
import { cleanTags } from "./tags.ts";

export interface NoteSource {
  /** `<module>/<entity>` */
  type: string;
  id: string;
}

export interface SourcedNote {
  title: string;
  body: string;
  tags: readonly string[];
  source: NoteSource & { label: string };
}

/** The notes written for records of other modules */
export function noteSources(db: Kysely<NotesDb>) {
  const about = (userId: string, source: NoteSource) =>
    db
      .selectFrom("note")
      .where("user_id", "=", userId)
      .where("source_type", "=", source.type)
      .where("source_id", "=", source.id);

  return {
    /** the note of the record with this title, written now unless it is there already */
    async ensure(userId: string, note: SourcedNote): Promise<{ id: string; created: boolean }> {
      const inserted = await db
        .insertInto("note")
        .values({
          user_id: userId,
          title: note.title,
          body: note.body,
          tags: cleanTags(note.tags),
          archived_at: null,
          source_type: note.source.type,
          source_id: note.source.id,
          source_label: note.source.label,
          source_key: note.title,
        })
        .onConflict((conflict) => conflict.doNothing())
        .returning("id")
        .executeTakeFirst();
      if (inserted) return { id: inserted.id, created: true };
      const existing = await about(userId, note.source)
        .select("id")
        .where("source_key", "=", note.title)
        .executeTakeFirstOrThrow();
      return { id: existing.id, created: false };
    },

    /** newest first */
    list: (userId: string, source: NoteSource) =>
      about(userId, source)
        .select(["id", "title", "updated_at", "archived_at"])
        .orderBy("created_at", "desc")
        .limit(100)
        .execute(),

    /** takes back a note nobody has written in since it was made */
    async removeUntouched(userId: string, source: NoteSource, id: string): Promise<boolean> {
      const result = await db
        .deleteFrom("note")
        .where("user_id", "=", userId)
        .where("source_type", "=", source.type)
        .where("source_id", "=", source.id)
        .where("id", "=", id)
        .where("archived_at", "is", null)
        .whereRef("updated_at", "=", "created_at")
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },

    async of(userId: string, id: string): Promise<(NoteSource & { label: string }) | null> {
      const row = await db
        .selectFrom("note")
        .select(["source_type", "source_id", "source_label"])
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      if (!row?.source_type || !row.source_id) return null;
      return { type: row.source_type, id: row.source_id, label: row.source_label ?? "" };
    },
  };
}

export type NoteSources = ReturnType<typeof noteSources>;
