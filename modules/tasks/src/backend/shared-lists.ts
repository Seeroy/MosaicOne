import type { ModuleShares, OpenedShare } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { selectTasks, toRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";

// what others shared with the user: task lists, only read, always named with their owner (ADR-0079)

export interface SharedList {
  id: string;
  name: string;
  /** whose list it is */
  owner: string;
  /** what the user may do in it: read, or also add, change, tick and delete */
  level: "read" | "write";
  open: number;
}

export interface SharedTask {
  id: string;
  title: string;
  notes: string;
  dueOn: string | null;
  priority: number;
  done: boolean;
  repeat: string | null;
  items: Array<{ id: string; title: string; done: boolean }>;
}

export interface SharedListOfTasks extends SharedList {
  tasks: SharedTask[];
}

const MAX_TASKS = 200;

async function listOf(shared: OpenedShare, id: string): Promise<SharedList | null> {
  const db = shared.db<TasksDb>();
  // the opened grant shows the user's own rows beside it, so the owner is named in every filter
  const list = await db
    .selectFrom("task_list")
    .select(["id", "name"])
    .where("user_id", "=", shared.ownerId)
    .where("id", "=", id)
    .executeTakeFirst();
  if (!list) return null;
  const open = await db
    .selectFrom("task")
    .select((eb) => eb.fn.countAll<string>().as("n"))
    .where("user_id", "=", shared.ownerId)
    .where("list_id", "=", id)
    .where("done_at", "is", null)
    .executeTakeFirstOrThrow();
  return {
    id: list.id,
    name: list.name,
    owner: shared.ownerName,
    level: shared.level,
    open: Number(open.n),
  };
}

export function createSharedLists(shares: ModuleShares) {
  /** the lists others opened to the user, for the entry that may open anything of the kind */
  const lists = async (userId: string): Promise<SharedList[]> => {
    const found: SharedList[] = [];
    for (const { id } of await shares.received(userId, "list")) {
      const shared = await shares.open(userId, "list", id);
      const list = shared && (await listOf(shared, id));
      if (list) found.push(list);
    }
    return found.toSorted((a, b) => a.name.localeCompare(b.name));
  };

  /** one list with its tasks; null when it is not shared with the user, or not any more */
  const tasks = async (
    userId: string,
    id: string,
    options: { status: "open" | "done" | "all"; limit?: number },
  ): Promise<SharedListOfTasks | null> => {
    const shared = await shares.open(userId, "list", id);
    if (!shared) return null;
    const list = await listOf(shared, id);
    if (!list) return null;
    const db = shared.db<TasksDb>();
    let query = selectTasks(db, shared.ownerId)
      .where("task.list_id", "=", id)
      .orderBy("task.done_at", (order) => order.asc().nullsFirst())
      .orderBy("task.due_on", (order) => order.asc().nullsLast())
      .orderBy("task.created_at")
      .limit(Math.min(options.limit ?? MAX_TASKS, MAX_TASKS));
    if (options.status === "open") query = query.where("task.done_at", "is", null);
    if (options.status === "done") query = query.where("task.done_at", "is not", null);
    const rows = (await query.execute()).map(toRow);
    const items =
      rows.length === 0
        ? []
        : await itemsOf(
            db,
            shared.ownerId,
            rows.map((row) => row.id),
          );
    return {
      ...list,
      tasks: rows.map((row) => ({
        id: row.id,
        title: row.title,
        notes: row.notes,
        dueOn: row.dueOn,
        priority: row.priority,
        done: row.done,
        repeat: row.repeat,
        items: items.filter((item) => item.taskId === row.id),
      })),
    };
  };

  /** the open tasks of received lists whose title holds the words, for the search of the hub */
  const matching = async (
    userId: string,
    words: string,
    limit: number,
  ): Promise<Array<{ task: SharedTask; list: SharedList }>> => {
    const needle = words.trim().toLowerCase();
    if (needle === "") return [];
    const found: Array<{ task: SharedTask; list: SharedList }> = [];
    for (const list of await lists(userId)) {
      const opened = await tasks(userId, list.id, { status: "open" });
      for (const task of opened?.tasks ?? []) {
        if (task.title.toLowerCase().includes(needle)) found.push({ task, list });
      }
      if (found.length >= limit) break;
    }
    return found.slice(0, limit);
  };

  return { lists, tasks, matching };
}

async function itemsOf(
  db: Kysely<TasksDb>,
  ownerId: string,
  taskIds: readonly string[],
): Promise<Array<{ id: string; taskId: string; title: string; done: boolean }>> {
  const rows = await db
    .selectFrom("checklist_item")
    .select(["id", "task_id", "title", "done_at"])
    .where("user_id", "=", ownerId)
    .where("task_id", "in", [...taskIds])
    .where("promoted_at", "is", null)
    .orderBy("position")
    .execute();
  return rows.map((row) => ({
    id: row.id,
    taskId: row.task_id,
    title: row.title,
    done: row.done_at !== null,
  }));
}

export type SharedLists = ReturnType<typeof createSharedLists>;
