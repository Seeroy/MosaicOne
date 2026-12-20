import { callLine, defineTool, type ToolDefinition } from "@mosaic/sdk";
import { z } from "zod";
import { LABELS } from "./call-words.ts";
import { type ChecklistStore, MAX_ITEMS } from "./checklist-store.ts";
import { confirmWords } from "./confirm-words.ts";
import { progressOf, short, TaskNotFound, titleOf } from "./present.ts";
import { Id, ItemTitles } from "./schemas.ts";
import type { TasksStore } from "./tasks-store.ts";

class ItemNotFound extends Error {
  constructor() {
    super("Checklist item not found: read the task with tasks.get");
  }
}

export function checklistTools(store: TasksStore, checklist: ChecklistStore): ToolDefinition[] {
  const state = async (userId: string, taskId: string) => {
    const task = await store.get(userId, taskId);
    if (!task) throw new TaskNotFound();
    const items = await checklist.items(userId, taskId);
    return {
      taskId,
      title: task.title,
      progress: progressOf(task),
      items,
      // the owner decides: the task never closes by itself
      ...(!task.done &&
        items.length > 0 &&
        items.every((item) => item.done) && { allTicked: "ask whether to complete the task" }),
    };
  };

  const add = defineTool({
    name: "tasks.add_items",
    label: LABELS.addItems,
    summary: async ({ input, ctx }) =>
      callLine(
        LABELS.addItems,
        ctx.locale,
        `${await titleOf(store, ctx.userId, input.taskId)}: ${input.items.join(", ")}`,
      ),
    description: `Add items to the checklist of a task, at most ${MAX_ITEMS} in all. A new task takes its items in tasks.create`,
    kind: "write",
    input: z.object({ taskId: Id.describe("Task id from tasks.search"), items: ItemTitles }),
    preview: async ({ input, ctx }) => {
      const task = await store.get(ctx.userId, input.taskId);
      if (!task) throw new TaskNotFound();
      const words = confirmWords(ctx.locale);
      return {
        kind: "properties",
        rows: [
          { label: words.task, value: short(task.title) },
          { label: words.newItems, value: short(input.items.join(", "), 300) },
        ],
      };
    },
    run: async ({ input, ctx }) => {
      if (!(await checklist.add(ctx.userId, input.taskId, input.items))) throw new TaskNotFound();
      return state(ctx.userId, input.taskId);
    },
  });

  const check = defineTool({
    name: "tasks.check_item",
    label: LABELS.checkItem,
    summary: async ({ input, ctx }) => {
      const items = await checklist.items(ctx.userId, input.taskId);
      const item = items.find((each) => each.id === input.itemId);
      if (!item) throw new ItemNotFound();
      return callLine(input.done ? LABELS.checkItem : LABELS.uncheckItem, ctx.locale, item.title);
    },
    description:
      "Tick an item of a checklist, or untick it with done=false. Item ids come from tasks.get. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ taskId: Id, itemId: Id, done: z.boolean().default(true) }),
    run: async ({ input, ctx }) => {
      const changed = await checklist.change(ctx.userId, input.taskId, input.itemId, {
        done: input.done,
      });
      if (!changed) throw new ItemNotFound();
      return state(ctx.userId, input.taskId);
    },
    undo: async ({ input, ctx }) => ({
      restored: await checklist.change(ctx.userId, input.taskId, input.itemId, {
        done: !input.done,
      }),
    }),
  });

  return [add, check];
}
