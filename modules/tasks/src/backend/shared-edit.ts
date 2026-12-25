import type { ModuleShares, OpenedShare } from "@mosaic/sdk";
import { ModuleError, todayIn } from "@mosaic/sdk";
import type { SharedAdd, SharedPatch } from "./shared-edit-schemas.ts";
import type { SharedTask } from "./shared-lists.ts";
import { TaskHidden, type TaskRow } from "./task-row.ts";
import { createTasksStore } from "./tasks-store.ts";
import type { TasksDb } from "./tasks-db.ts";

// what an editor of a shared list may do inside it: add, change, tick and delete tasks of that list and no other

/** the list is not shared with the user to edit, or not any more */
export class ListNotEditable extends ModuleError {
  constructor() {
    super(
      "LIST_NOT_EDITABLE",
      {},
      "No such list is shared with the user to edit: look it up with tasks.shared_lists",
    );
  }
}

/** Postgres refused a row the grant does not cover: revoked between the check and the statement */
const refusedByPolicy = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === "42501";

/** what the editor gets back: the fields of the list, none of the owner's plan, source or reminders */
const shown = (task: TaskRow): SharedTask => ({
  id: task.id,
  title: task.title,
  notes: task.notes,
  dueOn: task.dueOn,
  priority: task.priority,
  done: task.done,
  repeat: task.repeat,
  items: [],
});

export interface SharedEditing {
  add(userId: string, listId: string, input: SharedAdd): Promise<SharedTask>;
  /** null when the task is not in that list */
  patch(
    userId: string,
    listId: string,
    taskId: string,
    changes: SharedPatch,
    timeZone: string,
  ): Promise<SharedTask | null>;
  remove(userId: string, listId: string, taskId: string): Promise<boolean>;
}

const done = async <T>(
  shared: OpenedShare,
  listId: string,
  what: { action: string; taskId: string; change: string },
  value: T,
): Promise<T> => {
  // the owner's reminders and the like follow in their own handler, bound to the owner
  await shared.log(what.action, { listId, taskId: what.taskId });
  await shared.emit("tasks.shared_changed", {
    listId,
    taskId: what.taskId,
    change: what.change,
  });
  return value;
};

/** a task of this list and no other: the grant covers one list, the rest of the owner stays out of sight */
const inList = async (
  store: ReturnType<typeof createTasksStore>,
  ownerId: string,
  listId: string,
  taskId: string,
): Promise<TaskRow | null> => {
  const task = await store.get(ownerId, taskId);
  return task && task.listId === listId ? task : null;
};

const guarded = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (error: unknown) {
    if (refusedByPolicy(error) || error instanceof TaskHidden) throw new ListNotEditable();
    throw error;
  }
};

export function createSharedEditing(shares: ModuleShares): SharedEditing {
  /** opens the grant to write: null means nobody shared the list, a read grant is refused by the core */
  const opened = async (userId: string, listId: string): Promise<OpenedShare> => {
    const shared = await shares.open(userId, "list", listId, "write");
    if (!shared) throw new ListNotEditable();
    return shared;
  };

  return {
    async add(userId, listId, input) {
      const shared = await opened(userId, listId);
      const store = createTasksStore(shared.db<TasksDb>());
      return guarded(async () => {
        const task = await store.create(shared.ownerId, {
          title: input.title,
          notes: input.notes,
          dueOn: input.dueOn,
          priority: input.priority,
          estimateMinutes: null,
          listId,
          items: input.items,
        });
        return done(
          shared,
          listId,
          { action: "shared_add", taskId: task.id, change: "created" },
          shown(task),
        );
      });
    },

    async patch(userId, listId, taskId, changes, timeZone) {
      const shared = await opened(userId, listId);
      const store = createTasksStore(shared.db<TasksDb>());
      return guarded(async () => {
        let task = await inList(store, shared.ownerId, listId, taskId);
        if (!task) return null;
        const { done: tick, ...fields } = changes;
        if (Object.keys(fields).length > 0) {
          task = await store.update(shared.ownerId, taskId, fields);
          if (!task) return null;
        }
        if (tick !== undefined) {
          task = await store.setDone(shared.ownerId, taskId, tick, todayIn(timeZone));
          if (!task) return null;
        }
        const change = tick === undefined ? "updated" : tick ? "done" : "reopened";
        const action = tick === undefined ? "shared_update" : "shared_tick";
        return done(shared, listId, { action, taskId, change }, shown(task));
      });
    },

    async remove(userId, listId, taskId) {
      const shared = await opened(userId, listId);
      const store = createTasksStore(shared.db<TasksDb>());
      return guarded(async () => {
        if (!(await inList(store, shared.ownerId, listId, taskId))) return false;
        if (!(await store.remove(shared.ownerId, taskId))) return false;
        return done(shared, listId, { action: "shared_remove", taskId, change: "removed" }, true);
      });
    },
  };
}
