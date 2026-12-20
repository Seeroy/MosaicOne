import { ModuleError } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import type { TasksDb } from "./tasks-db.ts";

export const MAX_ITEMS = 50;

export interface ChecklistItem {
  id: string;
  title: string;
  done: boolean;
}

export class ChecklistFull extends ModuleError {
  constructor() {
    super("CHECKLIST_FULL", { max: MAX_ITEMS }, `A checklist holds at most ${MAX_ITEMS} items`);
  }
}

/** A change of the checklist is a change of its task: a next instance somebody worked on is not taken back */
const touch = async (db: Kysely<TasksDb>, userId: string, taskId: string): Promise<boolean> => {
  const result = await db
    .updateTable("task")
    .set({ updated_at: new Date() })
    .where("user_id", "=", userId)
    .where("id", "=", taskId)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
};

const visible = (db: Kysely<TasksDb>, userId: string, taskId: string) =>
  db
    .selectFrom("checklist_item")
    .where("user_id", "=", userId)
    .where("task_id", "=", taskId)
    .where("promoted_at", "is", null);

const readItems = async (
  db: Kysely<TasksDb>,
  userId: string,
  taskId: string,
): Promise<ChecklistItem[]> => {
  const rows = await visible(db, userId, taskId)
    .select(["id", "title", "done_at"])
    .orderBy("position")
    .orderBy("id")
    .execute();
  return rows.map((row) => ({ id: row.id, title: row.title, done: row.done_at !== null }));
};

export const appendItems = async (
  db: Kysely<TasksDb>,
  userId: string,
  taskId: string,
  titles: readonly string[],
): Promise<void> => {
  const present = await visible(db, userId, taskId)
    .select((eb) => [eb.fn.countAll<string>().as("count"), eb.fn.max("position").as("last")])
    .executeTakeFirstOrThrow();
  if (Number(present.count) + titles.length > MAX_ITEMS) throw new ChecklistFull();
  if (titles.length === 0) return;
  const from = Number(present.last ?? 0);
  await db
    .insertInto("checklist_item")
    .values(
      titles.map((title, index) => ({
        user_id: userId,
        task_id: taskId,
        title,
        position: from + index + 1,
      })),
    )
    .execute();
};

/** The next instance of a repeating task starts with the same items, none of them ticked */
export async function copyChecklist(
  db: Kysely<TasksDb>,
  userId: string,
  from: string,
  to: string,
): Promise<void> {
  const items = await readItems(db, userId, from);
  await appendItems(
    db,
    userId,
    to,
    items.map((item) => item.title),
  );
}

export function createChecklistStore(db: Kysely<TasksDb>) {
  return {
    items: (userId: string, taskId: string): Promise<ChecklistItem[]> =>
      readItems(db, userId, taskId),

    /** false when there is no such task of the owner */
    async add(userId: string, taskId: string, titles: readonly string[]): Promise<boolean> {
      return db.transaction().execute(async (tx) => {
        // the touch also locks the task, so two writers cannot both slip under the limit
        if (!(await touch(tx, userId, taskId))) return false;
        await appendItems(tx, userId, taskId, titles);
        return true;
      });
    },

    async change(
      userId: string,
      taskId: string,
      itemId: string,
      changes: { done?: boolean | undefined; title?: string | undefined },
    ): Promise<boolean> {
      return db.transaction().execute(async (tx) => {
        const result = await tx
          .updateTable("checklist_item")
          .set({
            ...(changes.title !== undefined && { title: changes.title }),
            ...(changes.done !== undefined && { done_at: changes.done ? new Date() : null }),
          })
          .where("user_id", "=", userId)
          .where("task_id", "=", taskId)
          .where("id", "=", itemId)
          .where("promoted_at", "is", null)
          .executeTakeFirst();
        if (result.numUpdatedRows === 0n) return false;
        return touch(tx, userId, taskId);
      });
    },

    async remove(userId: string, taskId: string, itemId: string): Promise<boolean> {
      return db.transaction().execute(async (tx) => {
        const result = await tx
          .deleteFrom("checklist_item")
          .where("user_id", "=", userId)
          .where("task_id", "=", taskId)
          .where("id", "=", itemId)
          .executeTakeFirst();
        if (result.numDeletedRows === 0n) return false;
        return touch(tx, userId, taskId);
      });
    },

    /** The order the owner dragged the items into; ids that are not named keep their places after the named ones */
    async reorder(userId: string, taskId: string, ids: readonly string[]): Promise<boolean> {
      return db.transaction().execute(async (tx) => {
        if (!(await touch(tx, userId, taskId))) return false;
        const present = await readItems(tx, userId, taskId);
        const named = ids.filter((id) => present.some((item) => item.id === id));
        const order = [
          ...new Set(named),
          ...present.map((item) => item.id).filter((id) => !named.includes(id)),
        ];
        for (const [index, id] of order.entries())
          await tx
            .updateTable("checklist_item")
            .set({ position: index + 1 })
            .where("id", "=", id)
            .execute();
        return true;
      });
    },

    /** The item becomes a task in the same list and on the same day; the id of the new task, or null */
    async promote(userId: string, taskId: string, itemId: string): Promise<string | null> {
      return db.transaction().execute(async (tx) => {
        const item = await visible(tx, userId, taskId)
          .selectAll()
          .where("id", "=", itemId)
          .forUpdate()
          .executeTakeFirst();
        if (!item) return null;
        const parent = await tx
          .selectFrom("task")
          .select(["list_id", "due_on"])
          .where("user_id", "=", userId)
          .where("id", "=", taskId)
          .executeTakeFirstOrThrow();
        const created = await tx
          .insertInto("task")
          .values({
            user_id: userId,
            title: item.title,
            list_id: parent.list_id,
            due_on: parent.due_on,
            done_at: item.done_at,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        await tx
          .updateTable("checklist_item")
          .set({ promoted_at: new Date(), promoted_task_id: created.id })
          .where("id", "=", itemId)
          .execute();
        await touch(tx, userId, taskId);
        return created.id;
      });
    },

    /** "Undo" of a promotion: the item is back and the task it made is gone */
    async demote(userId: string, taskId: string, itemId: string): Promise<boolean> {
      return db.transaction().execute(async (tx) => {
        const item = await tx
          .selectFrom("checklist_item")
          .select("promoted_task_id")
          .where("user_id", "=", userId)
          .where("task_id", "=", taskId)
          .where("id", "=", itemId)
          .where("promoted_at", "is not", null)
          .forUpdate()
          .executeTakeFirst();
        if (!item) return false;
        if (item.promoted_task_id !== null)
          await tx
            .deleteFrom("task")
            .where("user_id", "=", userId)
            .where("id", "=", item.promoted_task_id)
            .execute();
        await tx
          .updateTable("checklist_item")
          .set({ promoted_at: null, promoted_task_id: null })
          .where("id", "=", itemId)
          .execute();
        return touch(tx, userId, taskId);
      });
    },
  };
}

export type ChecklistStore = ReturnType<typeof createChecklistStore>;
