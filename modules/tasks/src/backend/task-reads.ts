import { likePattern } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { findTask, selectTasks, type TaskRow, toRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";

export interface TaskFilter {
  view: "today" | "upcoming" | "open" | "done";
  /** the owner's calendar day */
  today: string;
  listId?: string | undefined;
  query?: string | undefined;
  limit: number;
}

export function taskReads(db: Kysely<TasksDb>) {
  const base = (userId: string) => selectTasks(db, userId);
  return {
    async list(userId: string, filter: TaskFilter): Promise<TaskRow[]> {
      let query = base(userId);
      switch (filter.view) {
        case "today":
          // overdue work is today's work too: it does not vanish at midnight
          query = query.where("task.done_at", "is", null).where("task.due_on", "<=", filter.today);
          break;
        case "upcoming":
          query = query.where("task.done_at", "is", null).where("task.due_on", ">", filter.today);
          break;
        case "open":
          query = query.where("task.done_at", "is", null);
          break;
        case "done":
          query = query.where("task.done_at", "is not", null);
          break;
        default:
          filter.view satisfies never;
      }
      if (filter.listId) query = query.where("task.list_id", "=", filter.listId);
      const text = filter.query?.trim();
      if (text) {
        const pattern = likePattern(text);
        query = query.where((eb) =>
          eb.or([eb("task.title", "ilike", pattern), eb("task.notes", "ilike", pattern)]),
        );
      }
      const ordered =
        filter.view === "done"
          ? query.orderBy("task.done_at", "desc")
          : query
              .orderBy("task.due_on", (order) => order.asc().nullsLast())
              .orderBy("task.priority", "desc")
              .orderBy("task.created_at", "asc");
      return (await ordered.limit(filter.limit).execute()).map(toRow);
    },

    async counts(
      userId: string,
      today: string,
    ): Promise<{ today: number; upcoming: number; open: number }> {
      const row = await db
        .selectFrom("task")
        .where("user_id", "=", userId)
        .where("done_at", "is", null)
        .select((eb) => [
          eb.fn.countAll<string>().filterWhere("due_on", "<=", today).as("today"),
          eb.fn.countAll<string>().filterWhere("due_on", ">", today).as("upcoming"),
          eb.fn.countAll<string>().as("open"),
        ])
        .executeTakeFirstOrThrow();
      return { today: Number(row.today), upcoming: Number(row.upcoming), open: Number(row.open) };
    },

    async overdue(userId: string, today: string): Promise<number> {
      const row = await db
        .selectFrom("task")
        .where("user_id", "=", userId)
        .where("done_at", "is", null)
        .where("due_on", "<", today)
        .select((eb) => eb.fn.countAll<string>().as("n"))
        .executeTakeFirstOrThrow();
      return Number(row.n);
    },

    get: (userId: string, id: string): Promise<TaskRow | null> => findTask(db, userId, id),

    async byIds(userId: string, ids: readonly string[]): Promise<TaskRow[]> {
      if (ids.length === 0) return [];
      return (await base(userId).where("task.id", "in", ids).execute()).map(toRow);
    },

    /** Tasks with these words in them, done ones last, the newest first */
    async matching(userId: string, text: string, limit: number): Promise<TaskRow[]> {
      let query = base(userId);
      if (text.trim()) {
        const pattern = likePattern(text.trim());
        query = query.where((eb) =>
          eb.or([eb("task.title", "ilike", pattern), eb("task.notes", "ilike", pattern)]),
        );
      }
      const rows = await query
        .orderBy("task.done_at", (order) => order.desc().nullsFirst())
        .orderBy("task.created_at", "desc")
        .limit(limit)
        .execute();
      return rows.map(toRow);
    },

    /** The instance a completed repeating task made, while it is there */
    async spawnedBy(userId: string, id: string): Promise<TaskRow | null> {
      const found = await db
        .selectFrom("task")
        .select("spawned_id")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return found?.spawned_id ? findTask(db, userId, found.spawned_id) : null;
    },

    /** Tasks, done ones included, whose block starts in `[from, to)` */
    async plannedBetween(userId: string, from: Date, to: Date): Promise<TaskRow[]> {
      const rows = await base(userId)
        .where("task.planned_start", ">=", from)
        .where("task.planned_start", "<", to)
        .orderBy("task.planned_start")
        .limit(500)
        .execute();
      return rows.map(toRow);
    },

    /** Tasks, done ones included, whose due day falls in `[from, to]` */
    async dueBetween(userId: string, from: string, to: string): Promise<TaskRow[]> {
      const rows = await base(userId)
        .where("task.due_on", ">=", from)
        .where("task.due_on", "<=", to)
        .orderBy("task.due_on")
        .orderBy("task.priority", "desc")
        .orderBy("task.created_at")
        .limit(500)
        .execute();
      return rows.map(toRow);
    },

    /** due and still open, done that day, or pinned by the owner */
    async goalPool(
      userId: string,
      day: string,
      from: Date,
      to: Date,
      pinned: readonly string[],
    ): Promise<TaskRow[]> {
      const rows = await base(userId)
        .where((eb) =>
          eb.or([
            eb.and([
              eb("task.due_on", "<=", day),
              eb.or([
                eb("task.done_at", "is", null),
                eb.and([eb("task.done_at", ">=", from), eb("task.done_at", "<", to)]),
              ]),
            ]),
            ...(pinned.length > 0 ? [eb("task.id", "in", pinned)] : []),
          ]),
        )
        .limit(500)
        .execute();
      return rows.map(toRow);
    },

    /** Every task of the owner, for the export of all data */
    async all(userId: string): Promise<TaskRow[]> {
      return (await base(userId).orderBy("task.created_at").limit(20_000).execute()).map(toRow);
    },

    /** how a reversible create finds its task, `undefined` day matches any for a repeating task */
    async newestLike(
      userId: string,
      title: string,
      dueOn: string | null | undefined,
    ): Promise<string | null> {
      let query = db
        .selectFrom("task")
        .select("id")
        .where("user_id", "=", userId)
        .where("title", "=", title);
      if (dueOn !== undefined)
        query =
          dueOn === null ? query.where("due_on", "is", null) : query.where("due_on", "=", dueOn);
      const found = await query.orderBy("created_at", "desc").executeTakeFirst();
      return found?.id ?? null;
    },
  };
}
