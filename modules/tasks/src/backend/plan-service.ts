import type { JsonObject } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { z } from "zod";
import { type PlannerDeps, planLayout } from "./plan-layout.ts";
import type { Announce } from "./source-events.ts";
import type { AcceptInput } from "./plan-schemas.ts";
import { type PlanSnapshot, PlanSnapshotSchema, planStore } from "./plan-store.ts";
import { dayBounds, instantOf } from "./plan-time.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";

const Snapshot = z.array(PlanSnapshotSchema);

/** Writes an accepted day plan within `tx`; the snapshot is what it replaced */
const apply = (
  tx: Kysely<TasksDb>,
  userId: string,
  timeZone: string,
  plan: z.output<typeof AcceptInput>,
): Promise<PlanSnapshot[]> => {
  const [from, to] = dayBounds(plan.date, timeZone);
  return planStore.applyDay(
    tx,
    userId,
    from,
    to,
    plan.blocks.map((block) => ({
      taskId: block.taskId,
      start: instantOf(plan.date, block.start, timeZone),
      minutes: block.minutes,
    })),
  );
};

export function createPlanService(deps: PlannerDeps & { announce: Announce }) {
  const { ctx, db, store, announce } = deps;
  const { day, week } = planLayout(deps);

  /** A day with an accepted plan is the one the evening asks about */
  const markAccepted = (userId: string, date: string): Promise<void> =>
    ctx.kv.set(userId, `plan:${date}`, true);

  const keep = (userId: string, key: string, entries: readonly PlanSnapshot[]): Promise<void> =>
    ctx.kv.set(
      userId,
      key,
      entries.map((entry): JsonObject => ({ ...entry })),
    );

  /** due days moved past the store, so the modules some of these tasks are kept for are told here */
  const moved = async (userId: string, entries: readonly PlanSnapshot[]): Promise<void> => {
    const tasks = await store.byIds(
      userId,
      entries.map((entry) => entry.id),
    );
    if (tasks.some((task) => task.source !== null)) await announce(userId);
  };

  const restore = async (userId: string, key: string): Promise<number> => {
    const stored = Snapshot.safeParse(await ctx.kv.get(userId, key));
    if (!stored.success) return 0;
    const count = await db
      .transaction()
      .execute((tx) => planStore.restore(tx, userId, stored.data));
    await ctx.kv.delete(userId, key);
    await moved(userId, stored.data);
    return count;
  };

  /** The proposal waits as one draft; a newer one of the same kind takes the place of the old */
  const propose = async (userId: string, entity: string, payload: JsonObject): Promise<string> => {
    const key = `draft:${entity}`;
    await discard(userId, entity);
    const draft = await ctx.drafts.create({ userId, entity, payload });
    await ctx.kv.set(userId, key, draft.id);
    return draft.id;
  };

  const discard = async (userId: string, entity: string): Promise<void> => {
    const old = await ctx.kv.get(userId, `draft:${entity}`);
    if (typeof old !== "string") return;
    await ctx.drafts.discard(userId, old);
    await ctx.kv.delete(userId, `draft:${entity}`);
  };

  /** Open tasks whose block lies on `date` or before it */
  const leftovers = async (userId: string, date: string, timeZone: string): Promise<TaskRow[]> => {
    const [, to] = dayBounds(date, timeZone);
    const ids = await planStore.openPlanned(db, userId, null, to);
    const tasks = await Promise.all(ids.map((id) => store.get(userId, id)));
    return tasks.filter((task) => task !== null);
  };

  const titles = async (userId: string, ids: readonly string[]): Promise<string[]> => {
    const tasks = await Promise.all(ids.map((id) => store.get(userId, id)));
    return tasks.flatMap((task) => (task ? [task.title] : []));
  };

  return {
    titles,
    day,
    week,
    apply,
    markAccepted,
    keep,
    restore,
    moved,
    propose,
    discard,
    leftovers,
  };
}

export type PlanService = ReturnType<typeof createPlanService>;
