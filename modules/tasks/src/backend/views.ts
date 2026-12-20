import {
  defineView,
  type Translate,
  type UiNode,
  type ViewDefinition,
  describeRule,
  addDays,
  todayIn,
} from "@mosaic/sdk";
import { z } from "zod";
import type { ChecklistItem, ChecklistStore } from "./checklist-store.ts";
import { shortDay } from "./dates.ts";
import { progressOf, short } from "./present.ts";
import { Id } from "./schemas.ts";
import { BUCKETS, bucketOf } from "../due-buckets.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

const BUCKET_TONE = {
  overdue: "down",
  today: "acc",
  week: "mnt",
  later: "mut",
  none: "mut",
} as const;

interface Line {
  task: TaskRow;
  due: string;
  repeat: string;
}

const line = (task: TaskRow, locale: string): Line => ({
  task,
  due: task.dueOn === null ? "" : shortDay(task.dueOn, locale),
  repeat: task.repeat === null ? "" : describeRule(task.repeat, locale),
});

const metaOf = (entry: Line): string =>
  [
    entry.due,
    entry.repeat,
    entry.task.checklist.total > 0 ? progressOf(entry.task) : "",
    entry.task.listName ?? "",
  ]
    .filter((part) => part !== "")
    .join(" · ");

/** The items of a checklist as rows with a tick each; all of them ticked asks about the task itself */
function itemRows(task: TaskRow, items: readonly ChecklistItem[], t: Translate) {
  const rows: UiNode[] = items.map((item) => ({
    type: "row",
    title: item.title,
    ...(item.done && { tone: "up", meta: t("view.ticked") }),
    actions: [
      {
        type: "button",
        label: t(item.done ? "view.untick" : "view.tick"),
        action: {
          tool: "tasks.check_item",
          input: { taskId: task.id, itemId: item.id, done: !item.done },
        },
      },
    ],
  }));
  if (!task.done && items.length > 0 && items.every((item) => item.done))
    rows.push({
      type: "row",
      title: t("view.closeTask"),
      tone: "acc",
      actions: [
        {
          type: "button",
          variant: "primary",
          label: t("view.done"),
          action: { tool: "tasks.complete", input: { id: task.id, done: true } },
        },
      ],
    });
  return rows;
}

function row(entry: Line, t: Translate, today: string): UiNode & { type: "row"; title: string } {
  const { task } = entry;
  const overdue = !task.done && task.dueOn !== null && task.dueOn < today;
  const meta = metaOf(entry);
  return {
    type: "row",
    title: task.title,
    ...(meta !== "" && { meta }),
    ...(overdue && { tone: "down" }),
    actions: [
      {
        type: "button",
        label: t(task.done ? "view.reopen" : "view.done"),
        action: { tool: "tasks.complete", input: { id: task.id, done: !task.done } },
      },
    ],
  };
}

export function taskViews(store: TasksStore, checklist: ChecklistStore): ViewDefinition[] {
  const today = defineView({
    id: "tasks.today",
    title: { ru: "Задачи на сегодня", en: "Tasks for today" },
    params: z.object({}),
    widget: { kind: "list", maxItems: 7 },
    load: async ({ ctx }) => {
      const date = todayIn(ctx.timeZone);
      const tasks = await store.list(ctx.userId, { view: "today", today: date, limit: 30 });
      return { date, lines: tasks.map((task) => line(task, ctx.locale)) };
    },
    render: ({ date, lines }, t) => ({
      type: "card",
      title: t("view.today"),
      sub: shortDay(date, t("view.locale")),
      children:
        lines.length === 0
          ? [{ type: "empty", title: t("emptyToday") }]
          : [{ type: "list", items: lines.map((entry) => row(entry, t, date)) }],
    }),
  });

  const week = defineView({
    id: "tasks.week",
    title: { ru: "Задачи на неделю", en: "Tasks of the week" },
    params: z.object({}),
    widget: { kind: "list", maxItems: 10 },
    load: async ({ ctx }) => {
      const date = todayIn(ctx.timeZone);
      const open = await store.list(ctx.userId, { view: "open", today: date, limit: 200 });
      const edge = addDays(date, 6);
      return {
        date,
        lines: open
          .filter((task) => task.dueOn !== null && task.dueOn <= edge)
          .map((task) => line(task, ctx.locale)),
      };
    },
    render: ({ date, lines }, t) => ({
      type: "card",
      title: t("view.week"),
      children:
        lines.length === 0
          ? [{ type: "empty", title: t("view.emptyWeek") }]
          : [{ type: "list", items: lines.map((entry) => row(entry, t, date)) }],
    }),
  });

  const board = defineView({
    id: "tasks.board",
    title: { ru: "Доска задач", en: "Task board" },
    params: z.object({}),
    load: async ({ ctx }) => {
      const date = todayIn(ctx.timeZone);
      const open = await store.list(ctx.userId, { view: "open", today: date, limit: 200 });
      return { date, lines: open.map((task) => line(task, ctx.locale)) };
    },
    render: ({ date, lines }, t) => ({
      type: "board",
      columns: BUCKETS.map((bucket) => ({
        id: bucket,
        title: t(`bucket.${bucket}`),
        tone: BUCKET_TONE[bucket],
        items: lines
          .filter((entry) => bucketOf(entry.task.dueOn, date, addDays(date, 7)) === bucket)
          .slice(0, 20)
          .map((entry) => row(entry, t, date)),
      })),
    }),
  });

  const one = defineView({
    id: "tasks.task",
    title: { ru: "Задача", en: "Task" },
    params: z.object({ id: Id }),
    widget: { kind: "card" },
    load: async ({ params, ctx }) => {
      const task = await store.get(ctx.userId, params.id);
      return (
        task && { ...line(task, ctx.locale), items: await checklist.items(ctx.userId, task.id) }
      );
    },
    render: (entry, t) => {
      if (entry === null) return { type: "empty", title: t("view.gone") };
      const { task, items } = entry;
      const facts = [
        entry.due && { label: t("dueLabel"), value: entry.due },
        entry.repeat && { label: t("repeatLabel"), value: entry.repeat },
        task.priority > 0 && { label: t("priorityLabel"), value: t(`priority${task.priority}`) },
        task.listName && { label: t("listLabel"), value: task.listName },
      ].filter((fact) => typeof fact === "object" && fact !== null);
      return {
        type: "card",
        title: task.title,
        ...(task.done && { sub: t("view.isDone") }),
        children: [
          ...(facts.length > 0 ? [{ type: "kv", items: facts }] : []),
          ...(task.notes === "" ? [] : [{ type: "text", text: short(task.notes, 400) }]),
          ...(items.length > 0 ? [{ type: "list", items: itemRows(task, items, t) }] : []),
        ],
        actions: [
          {
            type: "button",
            variant: "primary",
            label: t(task.done ? "view.reopen" : "view.done"),
            action: { tool: "tasks.complete", input: { id: task.id, done: !task.done } },
          },
        ],
      };
    },
  });

  // a list widget carries a button on every row, which is how a checklist is ticked from Telegram
  const items = defineView({
    id: "tasks.checklist",
    title: { ru: "Чек-лист задачи", en: "Checklist of a task" },
    params: z.object({ id: Id }),
    widget: { kind: "list", maxItems: 12 },
    load: async ({ params, ctx }) => {
      const task = await store.get(ctx.userId, params.id);
      return task && { task, items: await checklist.items(ctx.userId, task.id) };
    },
    render: (data, t) => {
      if (data === null) return { type: "empty", title: t("view.gone") };
      return {
        type: "card",
        title: data.task.title,
        sub: progressOf(data.task),
        children:
          data.items.length === 0
            ? [{ type: "empty", title: t("view.noItems") }]
            : [{ type: "list", items: itemRows(data.task, data.items, t) }],
      };
    },
  });

  return [today, week, board, one, items];
}
