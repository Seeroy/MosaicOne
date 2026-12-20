import { type ShareDefinition, uuidsOf } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import type { TasksDb } from "./tasks-db.ts";

/** what a list is called, for the offer and the screen of access */
export const sharedLists = (db: Kysely<TasksDb>): ShareDefinition => ({
  kind: "list",
  describe: async ({ userId, ids }) => {
    const wanted = uuidsOf(ids);
    if (wanted.length === 0) return [];
    return db
      .selectFrom("task_list")
      .select(["id", "name as title"])
      .where("user_id", "=", userId)
      .where("id", "in", wanted)
      .execute();
  },
});
