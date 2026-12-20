import { ModuleError } from "@mosaic/sdk";
import type { ModuleCtx } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { z } from "zod";
import { type Goal, type GoalChoice, type GoalState, MAX_GOALS, pickGoals } from "./goals.ts";
import { dayBounds } from "./plan-time.ts";
import { TaskNotFound } from "./present.ts";
import type { TasksDb } from "./tasks-db.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

export class GoalsFull extends ModuleError {
  constructor() {
    super(
      "GOALS_FULL",
      { max: MAX_GOALS },
      `A day has at most ${MAX_GOALS} goals: remove one first`,
    );
  }
}

export interface GoalChange {
  /** `auto` forgets what was said about the task */
  taskId: string;
  state: GoalState | "auto";
}

const Snapshot = z.array(
  z.object({ taskId: z.string(), state: z.enum(["pinned", "removed"]), at: z.string() }),
);

const choices = (source: Kysely<TasksDb>, userId: string, date: string) =>
  source
    .selectFrom("day_goal")
    .select(["task_id", "state", "created_at"])
    .where("user_id", "=", userId)
    .where("day", "=", date)
    .orderBy("created_at")
    .orderBy("task_id")
    .execute();

export function createGoals(ctx: ModuleCtx, db: Kysely<TasksDb>, store: TasksStore) {
  const of = async (
    userId: string,
    date: string,
    timeZone: string,
  ): Promise<Array<Goal<TaskRow>>> => {
    const said: GoalChoice[] = (await choices(db, userId, date)).map((row) => ({
      taskId: row.task_id,
      state: row.state,
    }));
    const [from, to] = dayBounds(date, timeZone);
    const pinned = said.filter((choice) => choice.state === "pinned").map((one) => one.taskId);
    return pickGoals(await store.goalPool(userId, date, from, to, pinned), said);
  };

  /** Applies the changes of one request; what was there before is kept for "Undo" */
  const change = async (
    userId: string,
    date: string,
    changes: readonly GoalChange[],
  ): Promise<void> => {
    for (const one of changes) if (!(await store.get(userId, one.taskId))) throw new TaskNotFound();
    const before = await db.transaction().execute(async (tx) => {
      const previous = await choices(tx, userId, date);
      for (const one of changes) {
        await tx
          .deleteFrom("day_goal")
          .where("user_id", "=", userId)
          .where("day", "=", date)
          .where("task_id", "=", one.taskId)
          .execute();
        if (one.state !== "auto")
          await tx
            .insertInto("day_goal")
            .values({ user_id: userId, day: date, task_id: one.taskId, state: one.state })
            .execute();
      }
      const now = await choices(tx, userId, date);
      if (now.filter((row) => row.state === "pinned").length > MAX_GOALS) throw new GoalsFull();
      return previous;
    });
    await ctx.kv.set(
      userId,
      `goals-undo:${date}`,
      before.map((row) => ({
        taskId: row.task_id,
        state: row.state,
        at: row.created_at.toISOString(),
      })),
    );
  };

  const undo = async (userId: string, date: string): Promise<boolean> => {
    const stored = Snapshot.safeParse(await ctx.kv.get(userId, `goals-undo:${date}`));
    if (!stored.success) return false;
    await db.transaction().execute(async (tx) => {
      await tx
        .deleteFrom("day_goal")
        .where("user_id", "=", userId)
        .where("day", "=", date)
        .execute();
      for (const row of stored.data)
        if (await store.get(userId, row.taskId))
          await tx
            .insertInto("day_goal")
            .values({
              user_id: userId,
              day: date,
              task_id: row.taskId,
              state: row.state,
              created_at: new Date(row.at),
            })
            .execute();
    });
    await ctx.kv.delete(userId, `goals-undo:${date}`);
    return true;
  };

  return { of, change, undo };
}

export type Goals = ReturnType<typeof createGoals>;
