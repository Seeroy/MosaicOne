import type { DataExportProvider, IcsItem } from "@mosaic/sdk";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

// iCalendar counts the other way round: 1 is the highest, 0 is not written at all
const ICS_PRIORITY: Readonly<Record<number, number>> = { 1: 9, 2: 5, 3: 1 };

function asTodo(task: TaskRow, timeZone: string): IcsItem {
  const priority = ICS_PRIORITY[task.priority];
  return {
    type: "todo",
    uid: `task-${task.id}`,
    title: task.title,
    ...(task.notes !== "" && { notes: task.notes.slice(0, 10_000) }),
    timeZone,
    ...(task.dueOn !== null && { due: task.dueOn }),
    ...(task.doneAt !== null && { completedAt: new Date(task.doneAt).toISOString() }),
    ...(priority !== undefined && { priority }),
  };
}

/** The tables go out with the core's export; this adds the tasks as to-dos a calendar application reads */
export function tasksExport(store: TasksStore): DataExportProvider {
  return async ({ userId, timeZone }) => ({
    calendar: (await store.all(userId)).map((task) => asTodo(task, timeZone)),
  });
}
