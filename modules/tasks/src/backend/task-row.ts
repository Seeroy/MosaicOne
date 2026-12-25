import type { Kysely, Selectable } from "kysely";
import type { TasksDb } from "./tasks-db.ts";

export interface TaskSource {
  /** `<module>/<entity>` */
  type: string;
  id: string;
  label: string;
}

export interface TaskRow {
  id: string;
  listId: string | null;
  listName: string | null;
  title: string;
  notes: string;
  dueOn: string | null;
  priority: number;
  estimateMinutes: number | null;
  /** RRULE of a repeating task, counted in days */
  repeat: string | null;
  done: boolean;
  doneAt: Date | null;
  /** the block of the day plan, null for a task that has none */
  plannedStart: Date | null;
  plannedMinutes: number | null;
  /** the record of another module the task is kept for, null for the owner's own */
  source: TaskSource | null;
  /** the checklist, counted: both zero for a task without one */
  checklist: { done: number; total: number };
  createdAt: Date;
  updatedAt: Date;
}

const COLUMNS = [
  "task.id",
  "task.list_id",
  "task_list.name as list_name",
  "task.title",
  "task.notes",
  "task.due_on",
  "task.priority",
  "task.estimate_minutes",
  "task.done_at",
  "task.rrule",
  "task.planned_start",
  "task.planned_minutes",
  "task.source_type",
  "task.source_id",
  "task.source_label",
  "task.created_at",
  "task.updated_at",
] as const;

type NameOf<Column> = Column extends `task.${infer Name}` ? Name : never;
type TaskColumn = NameOf<(typeof COLUMNS)[number]> & keyof TasksDb["task"];

type Stored = Pick<Selectable<TasksDb["task"]>, TaskColumn> & {
  list_name: string | null;
  check_total: string | number | null;
  check_done: string | number | null;
};

export const toRow = (stored: Stored): TaskRow => ({
  id: stored.id,
  listId: stored.list_id,
  listName: stored.list_name,
  title: stored.title,
  notes: stored.notes,
  dueOn: stored.due_on,
  priority: stored.priority,
  estimateMinutes: stored.estimate_minutes,
  repeat: stored.rrule,
  done: stored.done_at !== null,
  doneAt: stored.done_at,
  plannedStart: stored.planned_start,
  plannedMinutes: stored.planned_minutes,
  source:
    stored.source_type === null || stored.source_id === null
      ? null
      : { type: stored.source_type, id: stored.source_id, label: stored.source_label ?? "" },
  checklist: { done: Number(stored.check_done ?? 0), total: Number(stored.check_total ?? 0) },
  createdAt: stored.created_at,
  updatedAt: stored.updated_at,
});

/** The tasks of one owner with the name of their list and the checklist counted */
export const selectTasks = (db: Kysely<TasksDb>, userId: string) =>
  db
    .selectFrom("task")
    .leftJoin("task_list", "task_list.id", "task.list_id")
    .select(COLUMNS)
    .select((eb) => {
      const items = eb
        .selectFrom("checklist_item")
        .whereRef("checklist_item.task_id", "=", "task.id")
        .where("checklist_item.promoted_at", "is", null);
      return [
        items.select((count) => count.fn.countAll<string>().as("n")).as("check_total"),
        items
          .where("checklist_item.done_at", "is not", null)
          .select((count) => count.fn.countAll<string>().as("n"))
          .as("check_done"),
      ];
    })
    .where("task.user_id", "=", userId);

export async function findTask(
  db: Kysely<TasksDb>,
  userId: string,
  id: string,
): Promise<TaskRow | null> {
  const stored = await selectTasks(db, userId).where("task.id", "=", id).executeTakeFirst();
  return stored ? toRow(stored) : null;
}

/** A row just written cannot be read back: what opened it, a share, is gone */
export class TaskHidden extends Error {
  override readonly name = "TaskHidden";
}

/** Read inside the writing transaction, so a write nobody may see any more is rolled back */
export async function findWritten(
  tx: Kysely<TasksDb>,
  userId: string,
  id: string,
): Promise<TaskRow> {
  const row = await findTask(tx, userId, id);
  if (!row) throw new TaskHidden();
  return row;
}
