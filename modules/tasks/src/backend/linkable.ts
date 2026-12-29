import { type LinkableKind, type LinkableRecord, uuidsOf } from "@mosaic/sdk";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

const dayOf = (day: string, locale: string): string =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${day}T00:00:00Z`),
  );

const record = (task: TaskRow, locale: string): LinkableRecord => {
  const about = [task.dueOn === null ? null : dayOf(task.dueOn, locale), task.listName]
    .filter((part) => part !== null)
    .join(" · ");
  return {
    id: task.id,
    title: task.title,
    subtitle: about,
    muted: task.done,
    ...(task.notes !== "" && { text: task.notes }),
  };
};

/** Tasks the owner may link to anything, the open ones first */
export const linkableTasks = (store: TasksStore): LinkableKind => ({
  entity: "task",
  title: { ru: "Задача", en: "Task" },
  icon: "check-circle",
  resolve: async ({ userId, ids, locale }) =>
    (await store.byIds(userId, uuidsOf(ids))).map((task) => record(task, locale)),
  search: async ({ userId, query, limit, locale }) =>
    (await store.matching(userId, query, limit)).map((task) => record(task, locale)),
});
