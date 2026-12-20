import { type ShareDefinition, uuidsOf } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import type { NotesDb } from "./notes-store.ts";

/** what a note is called, for the offer and the screen of access */
export const sharedNote = (db: Kysely<NotesDb>): ShareDefinition => ({
  kind: "note",
  describe: async ({ userId, ids }) => {
    const wanted = uuidsOf(ids);
    if (wanted.length === 0) return [];
    return db
      .selectFrom("note")
      .select(["id", "title"])
      .where("user_id", "=", userId)
      .where("id", "in", wanted)
      .execute();
  },
});
