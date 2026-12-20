import type { Kysely } from "kysely";
import { selectTasks, type TaskRow, type TaskSource, toRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";

export interface SourcedTask {
  title: string;
  notes: string;
  dueOn: string | null;
  estimateMinutes: number | null;
  listId: string | null;
  source: TaskSource;
}

/** The tasks other modules keep for their own records */
export function sourcedStore(db: Kysely<TasksDb>) {
  const find = async (
    userId: string,
    source: Pick<TaskSource, "type" | "id">,
  ): Promise<TaskRow | null> => {
    const stored = await selectTasks(db, userId)
      .where("task.source_type", "=", source.type)
      .where("task.source_id", "=", source.id)
      .executeTakeFirst();
    return stored ? toRow(stored) : null;
  };

  return {
    find,

    /** every task of the records of one module */
    async ofModule(userId: string, module: string): Promise<TaskRow[]> {
      const rows = await selectTasks(db, userId)
        .where("task.source_type", "like", `${module}/%`)
        .limit(20_000)
        .execute();
      // `_` of a module id would match any character in the pattern
      return rows.map(toRow).filter((task) => task.source?.type.startsWith(`${module}/`));
    },

    /** the task of the record, made now unless it is there already */
    async ensure(userId: string, task: SourcedTask): Promise<{ id: string; created: boolean }> {
      const inserted = await db
        .insertInto("task")
        .values({
          user_id: userId,
          title: task.title,
          notes: task.notes,
          due_on: task.dueOn,
          priority: 0,
          estimate_minutes: task.estimateMinutes,
          list_id: task.listId,
          source_type: task.source.type,
          source_id: task.source.id,
          source_label: task.source.label,
        })
        .onConflict((conflict) => conflict.doNothing())
        .returning("id")
        .executeTakeFirst();
      if (inserted) return { id: inserted.id, created: true };
      const existing = await find(userId, task.source);
      if (!existing) throw new Error("The task vanished while it was being made");
      return { id: existing.id, created: false };
    },

    /** minutes in focus by task id, the running session included */
    async focusSpans(userId: string, taskIds: readonly string[]) {
      if (taskIds.length === 0) return [];
      return db
        .selectFrom("focus_session")
        .select(["task_id", "planned_minutes", "started_at", "paused_at", "paused_ms", "ended_at"])
        .where("user_id", "=", userId)
        .where("task_id", "in", taskIds)
        .execute();
    },
  };
}

export type SourcedStore = ReturnType<typeof sourcedStore>;
