import type { Kysely } from "kysely";
import { taskLists } from "./task-lists.ts";
import { taskReads } from "./task-reads.ts";
import { taskWrites } from "./task-writes.ts";
import type { TasksDb } from "./tasks-db.ts";

export const createTasksStore = (db: Kysely<TasksDb>) => ({
  ...taskReads(db),
  ...taskLists(db),
  ...taskWrites(db),
});

export type TasksStore = ReturnType<typeof createTasksStore>;
