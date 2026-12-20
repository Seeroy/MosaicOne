import {
  callLine,
  defineTool,
  describeRule,
  describeWhen,
  type ToolDefinition,
  addDays,
  todayIn,
} from "@mosaic/sdk";
import { z } from "zod";
import { LABELS, searchedFor } from "./call-words.ts";
import type { ChecklistStore } from "./checklist-store.ts";
import { confirmWords } from "./confirm-words.ts";
import { short, summary, TaskNotFound, titleOf } from "./present.ts";
import { CreateInput, Day, Id, ListName, UpdateInput } from "./schemas.ts";
import type { TasksStore } from "./tasks-store.ts";

export function taskTools(store: TasksStore, checklist: ChecklistStore): ToolDefinition[] {
  const search = defineTool({
    name: "tasks.search",
    label: LABELS.search,
    summary: ({ input, ctx }) =>
      callLine(LABELS.search, ctx.locale, searchedFor(input, ctx.locale)),
    description:
      "Find tasks. By default the open ones, the earliest due first. `due`: today (including overdue), overdue, week (until a week from today)",
    kind: "read",
    lookup: true,
    input: z.object({
      query: z.string().max(200).optional(),
      status: z.enum(["open", "done"]).default("open"),
      due: z.enum(["today", "overdue", "week"]).optional(),
      list: ListName.optional(),
      limit: z.number().int().min(1).max(100).default(30),
    }),
    run: async ({ input, ctx }) => {
      const today = todayIn(ctx.timeZone);
      const listId = input.list
        ? (await store.lists(ctx.userId)).find(
            (l) => l.name.toLowerCase() === input.list?.toLowerCase(),
          )?.id
        : undefined;
      if (input.list && !listId) return { tasks: [] };
      let tasks = await store.list(ctx.userId, {
        view: input.status === "done" ? "done" : input.due === "today" ? "today" : "open",
        today,
        listId,
        query: input.query,
        limit: 100,
      });
      // the store's views cover today and open; the other windows are cut here from the same rows
      if (input.due === "overdue")
        tasks = tasks.filter((task) => task.dueOn !== null && task.dueOn < today);
      if (input.due === "week") {
        const edge = addDays(today, 7);
        tasks = tasks.filter((task) => task.dueOn !== null && task.dueOn <= edge);
      }
      return { today, tasks: tasks.slice(0, input.limit).map(summary) };
    },
  });

  const get = defineTool({
    name: "tasks.get",
    label: LABELS.get,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.get, ctx.locale, await titleOf(store, ctx.userId, input.id)),
    description: "Read one task in full, with its notes and checklist items",
    kind: "read",
    lookup: true,
    input: z.object({ id: Id }),
    run: async ({ input, ctx }) => {
      const task = await store.get(ctx.userId, input.id);
      if (!task) throw new TaskNotFound();
      return { ...task, items: await checklist.items(ctx.userId, task.id) };
    },
  });

  const lists = defineTool({
    name: "tasks.lists",
    label: LABELS.lists,
    description: "The lists (projects) of the owner with the number of open tasks in each",
    kind: "read",
    lookup: true,
    input: z.object({}),
    run: async ({ ctx }) => ({ lists: await store.lists(ctx.userId) }),
  });

  const create = defineTool({
    name: "tasks.create",
    label: LABELS.create,
    summary: ({ input, ctx }) =>
      input.dueOn
        ? callLine(
            LABELS.createFor(describeWhen(input.dueOn, ctx.timeZone, ctx.locale)),
            ctx.locale,
            input.title,
          )
        : callLine(LABELS.create, ctx.locale, input.title),
    description:
      "Add a task, once or repeating, with a checklist when it has parts. Runs at once and can be undone for ten minutes",
    kind: "write",
    reversible: true,
    input: CreateInput,
    run: async ({ input, ctx }) => {
      const listId = input.list ? await store.listIdByName(ctx.userId, input.list) : null;
      const dueOn = input.dueOn ?? (input.repeat ? todayIn(ctx.timeZone) : null);
      return summary(await store.create(ctx.userId, { ...input, dueOn, listId }));
    },
    undo: async ({ input, ctx }) => {
      const day = input.repeat && input.dueOn === null ? undefined : input.dueOn;
      const id = await store.newestLike(ctx.userId, input.title, day);
      return { removed: id !== null && (await store.remove(ctx.userId, id)) };
    },
  });

  const update = defineTool({
    name: "tasks.update",
    label: LABELS.update,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.update, ctx.locale, await titleOf(store, ctx.userId, input.id)),
    description:
      "Change the title, notes, priority, estimate, list or repeat rule of a task. Dates go through tasks.reschedule",
    kind: "write",
    input: UpdateInput,
    preview: async ({ input, ctx }) => {
      const task = await store.get(ctx.userId, input.id);
      if (!task) throw new TaskNotFound();
      const words = confirmWords(ctx.locale);
      const rows = [{ label: words.task, value: short(task.title) }];
      if (input.title !== undefined)
        rows.push({ label: words.newTitle, value: short(input.title) });
      if (input.notes !== undefined)
        rows.push({ label: words.newNotes, value: short(input.notes, 160) });
      if (input.priority !== undefined)
        rows.push({
          label: words.priority,
          value: words.priorities[input.priority] ?? String(input.priority),
        });
      if (input.estimateMinutes !== undefined)
        rows.push({
          label: words.estimate,
          value: input.estimateMinutes === null ? words.none : words.minutes(input.estimateMinutes),
        });
      if (input.list !== undefined)
        rows.push({ label: words.list, value: input.list ?? words.none });
      if (input.repeat !== undefined)
        rows.push({
          label: words.repeat,
          value: input.repeat === null ? words.none : describeRule(input.repeat, ctx.locale),
        });
      return { kind: "properties", rows };
    },
    run: async ({ input, ctx }) => {
      const { id, list, repeat, ...rest } = input;
      const listId =
        list === undefined
          ? undefined
          : list === null
            ? null
            : await store.listIdByName(ctx.userId, list);
      const task = await store.update(ctx.userId, id, {
        ...rest,
        listId,
        ...(repeat !== undefined && { repeat: { rule: repeat, today: todayIn(ctx.timeZone) } }),
      });
      if (!task) throw new TaskNotFound();
      return summary(task);
    },
  });

  const complete = defineTool({
    name: "tasks.complete",
    label: LABELS.complete,
    summary: async ({ input, ctx }) =>
      callLine(
        input.done ? LABELS.complete : LABELS.reopen,
        ctx.locale,
        await titleOf(store, ctx.userId, input.id),
      ),
    description:
      "Mark a task done, or open again with done=false. A repeating task makes its next one. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ id: Id, done: z.boolean().default(true) }),
    run: async ({ input, ctx }) => {
      const task = await store.setDone(ctx.userId, input.id, input.done, todayIn(ctx.timeZone));
      if (!task) throw new TaskNotFound();
      const next = input.done ? await store.spawnedBy(ctx.userId, input.id) : null;
      return { ...summary(task), ...(next && { next: summary(next) }) };
    },
    undo: async ({ input, ctx }) => ({
      restored:
        (await store.setDone(ctx.userId, input.id, !input.done, todayIn(ctx.timeZone))) !== null,
    }),
  });

  const reschedule = defineTool({
    name: "tasks.reschedule",
    label: LABELS.reschedule,
    summary: async ({ input, ctx }) =>
      callLine(
        input.dueOn === null
          ? LABELS.undate
          : LABELS.rescheduleTo(describeWhen(input.dueOn, ctx.timeZone, ctx.locale)),
        ctx.locale,
        await titleOf(store, ctx.userId, input.id),
      ),
    description:
      "Move the due day of a task, or clear it with dueOn=null. Of a repeating task only this one moves. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ id: Id, dueOn: Day.nullable() }),
    run: async ({ input, ctx }) => {
      const task = await store.reschedule(ctx.userId, input.id, input.dueOn);
      if (!task) throw new TaskNotFound();
      return summary(task);
    },
    undo: async ({ input, ctx }) => ({
      restored: await store.undoReschedule(ctx.userId, input.id),
    }),
  });

  const remove = defineTool({
    name: "tasks.delete",
    label: LABELS.remove,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.remove, ctx.locale, await titleOf(store, ctx.userId, input.id)),
    description:
      "Delete a task for good. Always asks the owner first; completing it is usually what is meant",
    kind: "destructive",
    input: z.object({ id: Id }),
    preview: async ({ input, ctx }) => {
      const task = await store.get(ctx.userId, input.id);
      if (!task) throw new TaskNotFound();
      return { kind: "summary", text: confirmWords(ctx.locale).remove(short(task.title)) };
    },
    run: async ({ input, ctx }) => ({ deleted: await store.remove(ctx.userId, input.id) }),
  });

  return [search, get, lists, create, update, complete, reschedule, remove];
}
