import type { Kysely, Selectable } from "kysely";
import { copyChecklist } from "./checklist-store.ts";
import { nextDue } from "./repeat.ts";
import { findTask, findWritten, type TaskRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";

/** The next instance of a repeating task; null when it does not repeat or the series is over */
async function spawnNext(
  tx: Kysely<TasksDb>,
  userId: string,
  current: Selectable<TasksDb["task"]>,
  today: string,
): Promise<string | null> {
  if (current.rrule === null || current.series_start === null) return null;
  const due = nextDue(current.rrule, current.series_start, current.due_on, today);
  if (due === null) return null;
  const next = await tx
    .insertInto("task")
    .values({
      user_id: userId,
      list_id: current.list_id,
      title: current.title,
      notes: current.notes,
      due_on: due,
      priority: current.priority,
      estimate_minutes: current.estimate_minutes,
      rrule: current.rrule,
      series_start: current.series_start,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  await copyChecklist(tx, userId, current.id, next.id);
  return next.id;
}

/** Removes the instance a completion made, unless the owner has changed it meanwhile */
async function takeBack(tx: Kysely<TasksDb>, userId: string, spawned: string): Promise<boolean> {
  const removed = await tx
    .deleteFrom("task")
    .where("id", "=", spawned)
    .where("user_id", "=", userId)
    .where("done_at", "is", null)
    .whereRef("updated_at", "=", "created_at")
    .executeTakeFirst();
  return removed.numDeletedRows > 0n;
}

/** reopening takes the next instance back unless the owner changed it, repeating a call changes nothing */
export function setTaskDone(
  db: Kysely<TasksDb>,
  userId: string,
  id: string,
  done: boolean,
  today: string,
): Promise<TaskRow | null> {
  return db.transaction().execute(async (tx) => {
    const current = await tx
      .selectFrom("task")
      .selectAll()
      .where("user_id", "=", userId)
      .where("id", "=", id)
      .forUpdate()
      .executeTakeFirst();
    if (!current) return null;
    if ((current.done_at !== null) === done) return findTask(tx, userId, id);
    let spawned = current.spawned_id;
    if (done && spawned === null) spawned = await spawnNext(tx, userId, current, today);
    else if (!done && spawned !== null && (await takeBack(tx, userId, spawned))) spawned = null;
    await tx
      .updateTable("task")
      .set({ done_at: done ? new Date() : null, spawned_id: spawned, updated_at: new Date() })
      .where("id", "=", id)
      .execute();
    return findWritten(tx, userId, id);
  });
}
