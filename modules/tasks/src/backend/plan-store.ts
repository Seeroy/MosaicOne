import type { Kysely } from "kysely";
import { z } from "zod";
import type { TasksDb } from "./tasks-db.ts";

export const PlanSnapshotSchema = z.object({
  id: z.string(),
  dueOn: z.string().nullable(),
  /** ISO 8601 UTC */
  plannedStart: z.string().nullable(),
  plannedMinutes: z.number().nullable(),
});

/** What a change of the plan replaced, so "Undo" puts back exactly that */
export type PlanSnapshot = z.output<typeof PlanSnapshotSchema>;

export interface Block {
  taskId: string;
  start: Date;
  minutes: number;
}

const snapshot = async (
  db: Kysely<TasksDb>,
  userId: string,
  ids: readonly string[],
): Promise<PlanSnapshot[]> => {
  if (ids.length === 0) return [];
  const rows = await db
    .selectFrom("task")
    .select(["id", "due_on", "planned_start", "planned_minutes"])
    .where("user_id", "=", userId)
    .where("id", "in", ids)
    .forUpdate()
    .execute();
  return rows.map((row) => ({
    id: row.id,
    dueOn: row.due_on,
    plannedStart: row.planned_start?.toISOString() ?? null,
    plannedMinutes: row.planned_minutes,
  }));
};

const openPlanned = async (
  db: Kysely<TasksDb>,
  userId: string,
  from: Date | null,
  to: Date,
): Promise<string[]> => {
  let query = db
    .selectFrom("task")
    .select("id")
    .where("user_id", "=", userId)
    .where("done_at", "is", null)
    .where("planned_start", "<", to);
  if (from) query = query.where("planned_start", ">=", from);
  return (await query.orderBy("planned_start").execute()).map((row) => row.id);
};

const setBlock = async (
  db: Kysely<TasksDb>,
  userId: string,
  taskId: string,
  block: { start: Date; minutes: number } | null,
): Promise<boolean> => {
  const result = await db
    .updateTable("task")
    .set({
      planned_start: block?.start ?? null,
      planned_minutes: block ? Math.min(1440, Math.max(5, block.minutes)) : null,
      updated_at: new Date(),
    })
    .where("user_id", "=", userId)
    .where("id", "=", taskId)
    .executeTakeFirst();
  return result.numUpdatedRows > 0n;
};

/** multi-task writes expect the caller's transaction, a draft commits inside the one the core opened */
export const planStore = {
  setBlock,
  openPlanned,

  /** done blocks stay as history */
  async applyDay(
    db: Kysely<TasksDb>,
    userId: string,
    from: Date,
    to: Date,
    blocks: readonly Block[],
  ): Promise<PlanSnapshot[]> {
    const previous = await openPlanned(db, userId, from, to);
    const before = await snapshot(db, userId, [
      ...new Set([...previous, ...blocks.map((block) => block.taskId)]),
    ]);
    const known = new Set(before.map((entry) => entry.id));
    for (const id of previous) await setBlock(db, userId, id, null);
    for (const block of blocks)
      if (known.has(block.taskId)) await setBlock(db, userId, block.taskId, block);
    return before;
  },

  /** Moves due days, as the week plan does */
  async applyDue(
    db: Kysely<TasksDb>,
    userId: string,
    changes: ReadonlyArray<{ taskId: string; dueOn: string }>,
  ): Promise<number> {
    let moved = 0;
    for (const change of changes) {
      const result = await db
        .updateTable("task")
        .set({ due_on: change.dueOn, updated_at: new Date() })
        .where("user_id", "=", userId)
        .where("id", "=", change.taskId)
        .where("done_at", "is", null)
        .executeTakeFirst();
      moved += Number(result.numUpdatedRows);
    }
    return moved;
  },

  /** Takes the open blocks before `to` off the plan and gives their tasks a new due day, or none */
  async carryOver(
    db: Kysely<TasksDb>,
    userId: string,
    to: Date,
    dueOn: string | null,
  ): Promise<PlanSnapshot[]> {
    const ids = await openPlanned(db, userId, null, to);
    const before = await snapshot(db, userId, ids);
    if (ids.length > 0)
      await db
        .updateTable("task")
        .set({ due_on: dueOn, planned_start: null, planned_minutes: null, updated_at: new Date() })
        .where("user_id", "=", userId)
        .where("id", "in", ids)
        .execute();
    return before;
  },

  async restore(
    db: Kysely<TasksDb>,
    userId: string,
    entries: readonly PlanSnapshot[],
  ): Promise<number> {
    let restored = 0;
    for (const entry of entries) {
      const result = await db
        .updateTable("task")
        .set({
          due_on: entry.dueOn,
          planned_start: entry.plannedStart === null ? null : new Date(entry.plannedStart),
          planned_minutes: entry.plannedMinutes,
          updated_at: new Date(),
        })
        .where("user_id", "=", userId)
        .where("id", "=", entry.id)
        .executeTakeFirst();
      restored += Number(result.numUpdatedRows);
    }
    return restored;
  },
};
