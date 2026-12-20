import type { Kysely } from "kysely";
import { appendItems } from "./checklist-store.ts";
import { normalizeRule } from "./repeat.ts";
import { setTaskDone } from "./task-completion.ts";
import { findTask, type TaskRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";

export interface TaskChanges {
  title?: string | undefined;
  notes?: string | undefined;
  dueOn?: string | null | undefined;
  priority?: number | undefined;
  estimateMinutes?: number | null | undefined;
  listId?: string | null | undefined;
  /** a new rule counts from the due day the task has, or from `today` when it has none */
  repeat?: { rule: string | null; today: string } | undefined;
}

const changeSet = (changes: TaskChanges) => ({
  ...(changes.title !== undefined && { title: changes.title }),
  ...(changes.notes !== undefined && { notes: changes.notes }),
  ...(changes.dueOn !== undefined && { due_on: changes.dueOn }),
  ...(changes.priority !== undefined && { priority: changes.priority }),
  ...(changes.estimateMinutes !== undefined && { estimate_minutes: changes.estimateMinutes }),
  ...(changes.listId !== undefined && { list_id: changes.listId }),
  updated_at: new Date(),
});

export function taskWrites(db: Kysely<TasksDb>) {
  return {
    async create(
      userId: string,
      input: {
        title: string;
        notes: string;
        dueOn: string | null;
        priority: number;
        estimateMinutes: number | null;
        listId: string | null;
        repeat?: string | null | undefined;
        items?: readonly string[] | undefined;
      },
    ): Promise<TaskRow> {
      const rrule = input.repeat ? normalizeRule(input.repeat) : null;
      const created = await db.transaction().execute(async (tx) => {
        const inserted = await tx
          .insertInto("task")
          .values({
            user_id: userId,
            title: input.title,
            notes: input.notes,
            due_on: input.dueOn,
            priority: input.priority,
            estimate_minutes: input.estimateMinutes,
            list_id: input.listId,
            rrule,
            series_start: rrule === null ? null : input.dueOn,
          })
          .returning("id")
          .executeTakeFirstOrThrow();
        await appendItems(tx, userId, inserted.id, input.items ?? []);
        return inserted;
      });
      const row = await findTask(db, userId, created.id);
      if (!row) throw new Error("The task vanished right after it was created");
      return row;
    },

    async update(userId: string, id: string, changes: TaskChanges): Promise<TaskRow | null> {
      const repeat = changes.repeat;
      const result = await db
        .updateTable("task")
        .set(changeSet(changes))
        .$if(repeat !== undefined, (query) =>
          query.set((eb) =>
            repeat?.rule
              ? {
                  rrule: normalizeRule(repeat.rule),
                  due_on: eb.fn.coalesce("due_on", eb.val(repeat.today)),
                  series_start: eb.fn.coalesce("due_on", eb.val(repeat.today)),
                }
              : { rrule: null, series_start: null },
          ),
        )
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return result.numUpdatedRows > 0n ? findTask(db, userId, id) : null;
    },

    setDone: (userId: string, id: string, done: boolean, today: string): Promise<TaskRow | null> =>
      setTaskDone(db, userId, id, done, today),

    /** Moves the due day and remembers the old one for "Undo" */
    async reschedule(userId: string, id: string, dueOn: string | null): Promise<TaskRow | null> {
      return db.transaction().execute(async (tx) => {
        const current = await tx
          .selectFrom("task")
          .select("due_on")
          .where("user_id", "=", userId)
          .where("id", "=", id)
          .forUpdate()
          .executeTakeFirst();
        if (!current) return null;
        await tx
          .insertInto("task_change")
          .values({ user_id: userId, task_id: id, field: "due_on", old_value: current.due_on })
          .execute();
        await tx
          .updateTable("task")
          .set({ due_on: dueOn, updated_at: new Date() })
          .where("id", "=", id)
          .execute();
        return findTask(tx, userId, id);
      });
    },

    /** Puts back the due day the last reschedule replaced; false when there is nothing to put back */
    async undoReschedule(userId: string, id: string): Promise<boolean> {
      return db.transaction().execute(async (tx) => {
        const change = await tx
          .selectFrom("task_change")
          .select(["id", "old_value"])
          .where("user_id", "=", userId)
          .where("task_id", "=", id)
          .where("field", "=", "due_on")
          .orderBy("created_at", "desc")
          .limit(1)
          .forUpdate()
          .executeTakeFirst();
        if (!change) return false;
        await tx
          .updateTable("task")
          .set({ due_on: change.old_value, updated_at: new Date() })
          .where("user_id", "=", userId)
          .where("id", "=", id)
          .execute();
        await tx.deleteFrom("task_change").where("id", "=", change.id).execute();
        return true;
      });
    },

    async remove(userId: string, id: string): Promise<boolean> {
      const result = await db
        .deleteFrom("task")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },
  };
}
