import {
  callLine,
  defineTool,
  ModuleError,
  type ToolDefinition,
  type ToolPreview,
} from "@mosaic/sdk";
import { z } from "zod";
import { LABELS } from "./call-words.ts";
import { confirmWords } from "./confirm-words.ts";
import { short } from "./present.ts";
import { Day, Id, ItemTitles } from "./schemas.ts";
import { ListNotEditable, type SharedEditing } from "./shared-edit.ts";
import type { SharedLists, SharedListOfTasks } from "./shared-lists.ts";

const Title = z.string().trim().min(1).max(300);

class TaskNotInList extends ModuleError {
  constructor() {
    super(
      "TASK_NOT_IN_LIST",
      {},
      "No such task in that shared list: look it up with tasks.shared_tasks",
    );
  }
}

const target = (input: { listId: string }) => ({ kind: "list", id: input.listId });

/** the list as the user may edit it, or why not; said before a card is made, so a bad call never becomes one */
async function editableList(
  shared: SharedLists,
  userId: string,
  listId: string,
): Promise<SharedListOfTasks> {
  const list = await shared.tasks(userId, listId, { status: "all" });
  if (!list || list.level !== "write") throw new ListNotEditable();
  return list;
}

const taskOf = (list: SharedListOfTasks, id: string): SharedListOfTasks["tasks"][number] => {
  const task = list.tasks.find((candidate) => candidate.id === id);
  if (!task) throw new TaskNotInList();
  return task;
};

const rowsOf = (locale: string, list: SharedListOfTasks) => {
  const words = confirmWords(locale);
  return [
    { label: words.owner, value: short(list.owner) },
    { label: words.sharedList, value: short(list.name) },
  ];
};

/** Writing into lists others shared to edit: each call waits for a card at every level, naming the owner */
export function sharedEditTools(shared: SharedLists, editing: SharedEditing): ToolDefinition[] {
  const add = defineTool({
    name: "tasks.shared_add",
    label: LABELS.sharedAdd,
    summary: ({ input, ctx }) => callLine(LABELS.sharedAdd, ctx.locale, input.title),
    description:
      "Add a task to a list another person shared with the user to edit. Always asks the user first and names the owner. Only for lists from tasks.shared_lists with level write",
    kind: "write",
    input: z.object({
      listId: Id.describe("List id from tasks.shared_lists, a list the user may edit"),
      title: Title.describe("What to do, short, in the user's language"),
      notes: z.string().max(10_000).default(""),
      dueOn: Day.nullable().default(null),
      priority: z.number().int().min(0).max(3).default(0),
      items: ItemTitles.optional(),
    }),
    sharedTarget: ({ input }) => target(input),
    preview: async ({ input, ctx }): Promise<ToolPreview> => {
      const list = await editableList(shared, ctx.userId, input.listId);
      const words = confirmWords(ctx.locale);
      return {
        kind: "properties",
        rows: [...rowsOf(ctx.locale, list), { label: words.task, value: short(input.title) }],
      };
    },
    run: async ({ input, ctx }) => {
      const { listId, ...fields } = input;
      return editing.add(ctx.userId, listId, fields);
    },
  });

  const update = defineTool({
    name: "tasks.shared_update",
    label: LABELS.sharedUpdate,
    summary: ({ ctx }) => callLine(LABELS.sharedUpdate, ctx.locale),
    description:
      "Change, tick or untick a task of a list another person shared with the user to edit: title, notes, due day, priority or `done`. Always asks the user first and names the owner",
    kind: "write",
    input: z
      .object({
        listId: Id.describe("List id from tasks.shared_lists, a list the user may edit"),
        id: Id.describe("Task id from tasks.shared_tasks"),
        title: Title.optional(),
        notes: z.string().max(10_000).optional(),
        dueOn: Day.nullable().optional(),
        priority: z.number().int().min(0).max(3).optional(),
        done: z.boolean().optional(),
      })
      .refine((value) => Object.keys(value).length > 2, { message: "Nothing to change" }),
    sharedTarget: ({ input }) => target(input),
    preview: async ({ input, ctx }): Promise<ToolPreview> => {
      const list = await editableList(shared, ctx.userId, input.listId);
      const task = taskOf(list, input.id);
      const words = confirmWords(ctx.locale);
      const rows = [...rowsOf(ctx.locale, list), { label: words.task, value: short(task.title) }];
      if (input.title !== undefined)
        rows.push({ label: words.newTitle, value: short(input.title) });
      if (input.notes !== undefined)
        rows.push({ label: words.newNotes, value: short(input.notes, 160) });
      if (input.dueOn !== undefined)
        rows.push({ label: words.newDue, value: input.dueOn ?? words.none });
      if (input.priority !== undefined)
        rows.push({
          label: words.priority,
          value: words.priorities[input.priority] ?? String(input.priority),
        });
      if (input.done !== undefined)
        rows.push({ label: words.done, value: input.done ? words.ticked : words.unticked });
      return { kind: "properties", rows };
    },
    run: async ({ input, ctx }) => {
      const { listId, id, ...changes } = input;
      const task = await editing.patch(ctx.userId, listId, id, changes, ctx.timeZone);
      if (!task) throw new TaskNotInList();
      return task;
    },
  });

  const remove = defineTool({
    name: "tasks.shared_remove",
    label: LABELS.sharedRemove,
    summary: ({ ctx }) => callLine(LABELS.sharedRemove, ctx.locale),
    description:
      "Delete a task from a list another person shared with the user to edit. Always asks the user first and names the owner. The task is gone for the owner too",
    kind: "destructive",
    input: z.object({
      listId: Id.describe("List id from tasks.shared_lists, a list the user may edit"),
      id: Id.describe("Task id from tasks.shared_tasks"),
    }),
    sharedTarget: ({ input }) => target(input),
    preview: async ({ input, ctx }): Promise<ToolPreview> => {
      const list = await editableList(shared, ctx.userId, input.listId);
      const task = taskOf(list, input.id);
      return {
        kind: "properties",
        rows: [
          ...rowsOf(ctx.locale, list),
          { label: confirmWords(ctx.locale).task, value: short(task.title) },
        ],
      };
    },
    run: async ({ input, ctx }) => {
      if (!(await editing.remove(ctx.userId, input.listId, input.id))) throw new TaskNotInList();
      return { removed: true };
    },
  });

  return [add, update, remove];
}
