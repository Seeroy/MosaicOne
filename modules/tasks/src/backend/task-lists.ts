import type { Kysely } from "kysely";
import type { TasksDb } from "./tasks-db.ts";

/** The lists (projects) tasks are sorted into */
export function taskLists(db: Kysely<TasksDb>) {
  return {
    async lists(userId: string): Promise<Array<{ id: string; name: string; open: number }>> {
      const rows = await db
        .selectFrom("task_list")
        .leftJoin("task", (join) =>
          join.onRef("task.list_id", "=", "task_list.id").on("task.done_at", "is", null),
        )
        .select((eb) => [
          "task_list.id",
          "task_list.name",
          eb.fn.count<string>("task.id").as("open"),
        ])
        .where("task_list.user_id", "=", userId)
        .groupBy(["task_list.id", "task_list.name"])
        .orderBy("task_list.name")
        .execute();
      return rows.map((row) => ({ id: row.id, name: row.name, open: Number(row.open) }));
    },

    /** The list with this name (any case), made when it does not exist yet */
    async listIdByName(userId: string, name: string): Promise<string> {
      const found = await db
        .selectFrom("task_list")
        .select("id")
        .where("user_id", "=", userId)
        .where((eb) => eb(eb.fn("lower", ["name"]), "=", name.toLowerCase()))
        .executeTakeFirst();
      if (found) return found.id;
      const created = await db
        .insertInto("task_list")
        .values({ user_id: userId, name })
        .onConflict((conflict) => conflict.doNothing())
        .returning("id")
        .executeTakeFirst();
      if (created) return created.id;
      // a concurrent create won the unique index: read what it made
      const winner = await db
        .selectFrom("task_list")
        .select("id")
        .where("user_id", "=", userId)
        .where((eb) => eb(eb.fn("lower", ["name"]), "=", name.toLowerCase()))
        .executeTakeFirstOrThrow();
      return winner.id;
    },

    async listExists(userId: string, id: string): Promise<boolean> {
      const found = await db
        .selectFrom("task_list")
        .select("id")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return found !== undefined;
    },

    async removeList(userId: string, id: string): Promise<boolean> {
      const result = await db
        .deleteFrom("task_list")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },
  };
}
