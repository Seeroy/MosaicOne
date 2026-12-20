import { ModuleError } from "@mosaic/sdk";
import type { EntityRef, ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
import type { TasksStore } from "./tasks-store.ts";

const REMINDERS = "mosaic.reminders";
const MODULE_ID = "mosaic.tasks";

const taskRef = (id: string): EntityRef => ({ module: MODULE_ID, entity: "task", id });

const Reminder = z.object({
  id: z.uuid(),
  text: z.string(),
  at: z.string(),
  repeats: z.boolean(),
  past: z.boolean(),
  done: z.boolean(),
});
export type TaskReminder = z.output<typeof Reminder>;

const Listed = z.object({ reminders: z.array(Reminder) });
const Made = z.object({ id: z.uuid() });
const Changed = z.object({ ids: z.array(z.uuid()) });

export class RemindersMissing extends ModuleError {
  constructor() {
    super(
      "REMINDERS_MISSING",
      {},
      "Reminders cannot be set: the module mosaic.reminders 0.4.0 or newer is not active",
    );
  }
}

// what completing a task closed, so that opening it again brings back those and no others
const closedKey = (taskId: string): string => `reminded:${taskId}`;

/** the `reminders` module may be absent, and its failure never stops the owner's action */
export function createReminding(ctx: ModuleCtx) {
  const call = (userId: string, fn: string, args: Record<string, unknown>) =>
    ctx.modules.call(REMINDERS, fn, args, { userId });

  const quietly = async (what: string, work: () => Promise<void>): Promise<void> => {
    try {
      await work();
    } catch (error: unknown) {
      ctx.logger.info(`reminders of a task were not ${what}`, {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  };

  /** null: there is no module to keep them */
  const list = async (userId: string, taskId: string): Promise<TaskReminder[] | null> => {
    try {
      const answer = await call(userId, "listAbout", { ref: taskRef(taskId) });
      return Listed.parse(answer).reminders;
    } catch (error: unknown) {
      ctx.logger.info("reminders are not available", {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  };

  const add = async (
    userId: string,
    task: { id: string; title: string },
    at: string,
  ): Promise<string> => {
    const answer = await call(userId, "createFor", {
      ref: taskRef(task.id),
      title: task.title.slice(0, 500),
      at,
      automatic: false,
    });
    return Made.parse(answer).id;
  };

  const remove = async (
    userId: string,
    taskId: string,
    ids: readonly string[],
  ): Promise<number> => {
    const answer = await call(userId, "removeAbout", { ref: taskRef(taskId), ids });
    return Changed.parse(answer).ids.length;
  };

  const finished = (userId: string, taskId: string): Promise<void> =>
    quietly("closed", async () => {
      const answer = await call(userId, "closeAbout", { ref: taskRef(taskId) });
      const { ids } = Changed.parse(answer);
      if (ids.length > 0) await ctx.kv.set(userId, closedKey(taskId), ids);
    });

  const reopened = (userId: string, taskId: string): Promise<void> =>
    quietly("reopened", async () => {
      const ids = z.array(z.uuid()).safeParse(await ctx.kv.get(userId, closedKey(taskId))).data;
      if (!ids) return;
      await call(userId, "reopenAbout", { ref: taskRef(taskId), ids });
      await ctx.kv.delete(userId, closedKey(taskId));
    });

  /** The next instance of a repeating task is reminded of as this one was, as many days later as it is due */
  const repeated = (userId: string, from: string, to: string, days: number): Promise<void> =>
    quietly("carried over", async () => {
      await call(userId, "copyAbout", { ref: taskRef(from), to: taskRef(to), days });
    });

  /** An instance that was taken back leaves no reminders behind */
  const gone = (userId: string, taskId: string): Promise<void> =>
    quietly("removed", async () => {
      const ids = (await list(userId, taskId))?.map((item) => item.id) ?? [];
      if (ids.length > 0) await remove(userId, taskId, ids);
    });

  return { list, add, remove, finished, reopened, repeated, gone };
}

export type Reminding = ReturnType<typeof createReminding>;

/** Whole calendar days from one due day to another */
const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** The same store, with the reminders of a task following it: done closes them, opening brings them back */
export function remindingStore(store: TasksStore, reminding: Reminding): TasksStore {
  return {
    ...store,
    async setDone(userId, id, done, today) {
      const before = await store.get(userId, id);
      const made = await store.spawnedBy(userId, id);
      const after = await store.setDone(userId, id, done, today);
      if (!before || !after || before.done === after.done) return after;
      if (!done) {
        await reminding.reopened(userId, id);
        if (made && !(await store.get(userId, made.id))) await reminding.gone(userId, made.id);
        return after;
      }
      await reminding.finished(userId, id);
      const next = await store.spawnedBy(userId, id);
      // only an instance made just now: one that was there already has its reminders
      if (!made && next?.dueOn && before.dueOn) {
        const days = daysBetween(before.dueOn, next.dueOn);
        if (days > 0) await reminding.repeated(userId, id, next.id, days);
      }
      return after;
    },
    async remove(userId, id) {
      const removed = await store.remove(userId, id);
      if (removed) await reminding.finished(userId, id);
      return removed;
    },
  };
}
