import { likePattern } from "@mosaic/sdk";
import type { Generated, Kysely } from "kysely";

export interface TemplateDb {
  item: {
    id: Generated<string>;
    user_id: string;
    title: string;
    created_at: Generated<Date>;
    deleted_at: Date | null;
  };
}

export interface Item {
  id: string;
  title: string;
}

const MAX_LISTED = 200;
// far longer than any "Undo" lasts
const KEPT_MS = 24 * 60 * 60 * 1000;

/** Every query takes the owner: another user's row does not exist for the module */
export function createItemsStore(db: Kysely<TemplateDb>) {
  const own = (userId: string) =>
    db.selectFrom("item").where("user_id", "=", userId).where("deleted_at", "is", null);
  const change = (userId: string) => db.updateTable("item").where("user_id", "=", userId);

  return {
    list: (userId: string, limit = MAX_LISTED): Promise<Item[]> =>
      own(userId).select(["id", "title"]).orderBy("created_at", "desc").limit(limit).execute(),
    /** the things whose words hold the typed ones, whatever the case */
    find: (userId: string, words: string, limit: number): Promise<Item[]> =>
      own(userId)
        .where("title", "ilike", likePattern(words))
        .select(["id", "title"])
        .orderBy("created_at", "desc")
        .limit(limit)
        .execute(),
    byIds: async (userId: string, ids: readonly string[]): Promise<Item[]> =>
      ids.length === 0 ? [] : own(userId).where("id", "in", ids).select(["id", "title"]).execute(),
    get: async (userId: string, id: string): Promise<Item | null> =>
      (await own(userId).where("id", "=", id).select(["id", "title"]).executeTakeFirst()) ?? null,
    add: (userId: string, title: string): Promise<Item> =>
      db
        .insertInto("item")
        .values({ user_id: userId, title })
        .returning(["id", "title"])
        .executeTakeFirstOrThrow(),
    /** the newest one with these words, for the undo of an add */
    newest: async (userId: string, title: string): Promise<string | null> => {
      const row = await own(userId)
        .where("title", "=", title)
        .select("id")
        .orderBy("created_at", "desc")
        .executeTakeFirst();
      return row?.id ?? null;
    },
    /** hides the line and drops for good the ones nobody can bring back any more */
    remove: async (userId: string, id: string): Promise<boolean> => {
      await db
        .deleteFrom("item")
        .where("user_id", "=", userId)
        .where("deleted_at", "<", new Date(Date.now() - KEPT_MS))
        .execute();
      const result = await change(userId)
        .set({ deleted_at: new Date() })
        .where("id", "=", id)
        .where("deleted_at", "is", null)
        .executeTakeFirst();
      return result.numUpdatedRows > 0n;
    },
    restore: async (userId: string, id: string): Promise<boolean> => {
      const result = await change(userId)
        .set({ deleted_at: null })
        .where("id", "=", id)
        .where("deleted_at", "is not", null)
        .executeTakeFirst();
      return result.numUpdatedRows > 0n;
    },
  };
}

export type ItemsStore = ReturnType<typeof createItemsStore>;
