import type { ModuleCtx } from "@mosaic/sdk";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

export const SOURCED_CHANGED = "tasks.sourced_changed";

/** a poke for the module a task is kept for: it asks `listFor` for what is true now */
export type Announce = (userId: string) => Promise<void>;

export const sourceAnnouncer =
  (ctx: Pick<ModuleCtx, "events" | "logger">): Announce =>
  async (userId) => {
    try {
      await ctx.events.emit(SOURCED_CHANGED, {}, { userId });
    } catch (error: unknown) {
      // the owner's write has happened, the other module catches up later
      ctx.logger.warn("a change of a sourced task was not announced", {
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  };

/** The same store, saying so when the owner changes a task another module keeps */
export function announcingStore(store: TasksStore, announce: Announce): TasksStore {
  const told = async (userId: string, task: TaskRow | null): Promise<TaskRow | null> => {
    if (task?.source) await announce(userId);
    return task;
  };
  return {
    ...store,
    update: async (userId, id, changes) => told(userId, await store.update(userId, id, changes)),
    setDone: async (userId, id, done, today) =>
      told(userId, await store.setDone(userId, id, done, today)),
    reschedule: async (userId, id, dueOn) =>
      told(userId, await store.reschedule(userId, id, dueOn)),
    async undoReschedule(userId, id) {
      const undone = await store.undoReschedule(userId, id);
      if (undone) await told(userId, await store.get(userId, id));
      return undone;
    },
    async remove(userId, id) {
      const task = await store.get(userId, id);
      const removed = await store.remove(userId, id);
      if (removed) await told(userId, task);
      return removed;
    },
  };
}
