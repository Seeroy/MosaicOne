import {
  callLine,
  defineTool,
  describeWhen,
  type HttpRoute,
  invalidRequest,
  isLocalDateTime,
  type ModuleCtx,
  NOT_FOUND,
  type ToolDefinition,
} from "@mosaic/sdk";
import { z } from "zod";
import { RemindersMissing, type Reminding } from "./reminding.ts";
import { Id } from "./schemas.ts";
import type { TasksStore } from "./tasks-store.ts";
import { TaskNotFound, titleOf } from "./present.ts";
import { LABELS } from "./call-words.ts";

const At = z
  .string()
  .refine(isLocalDateTime, "A time looks like 2026-12-03T10:00, wall-clock time with no offset")
  .describe("When: wall-clock time in the user's time zone, YYYY-MM-DDTHH:mm, no offset");

const RemindInput = z.object({ id: Id.describe("Task id from tasks.search"), at: At });

const madeKey = (taskId: string, at: string): string => `reminder-made:${taskId}:${at}`;

export function reminderTools(
  { kv }: ModuleCtx,
  store: TasksStore,
  reminding: Reminding,
): ToolDefinition[] {
  const remind = defineTool({
    name: "tasks.remind",
    label: LABELS.remind,
    summary: async ({ input, ctx }) =>
      callLine(
        LABELS.remindAt(describeWhen(input.at, ctx.timeZone, ctx.locale)),
        ctx.locale,
        await titleOf(store, ctx.userId, input.id),
      ),
    description:
      "Set a reminder about a task at a time: it leads to the task and is closed when the task is done. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: RemindInput,
    run: async ({ input, ctx }) => {
      const task = await store.get(ctx.userId, input.id);
      if (!task) throw new TaskNotFound();
      const known = await reminding.list(ctx.userId, task.id);
      if (known === null) throw new RemindersMissing();
      const id = await reminding.add(ctx.userId, task, input.at);
      // "Undo" takes back only a reminder this call made, not one that was there already
      if (!known.some((item) => item.id === id))
        await kv.set(ctx.userId, madeKey(task.id, input.at), id);
      return { task: task.title, at: input.at, reminderId: id };
    },
    undo: async ({ input, ctx }) => {
      const key = madeKey(input.id, input.at);
      const id = z.uuid().safeParse(await kv.get(ctx.userId, key)).data;
      if (id === undefined) return { removed: false };
      await kv.delete(ctx.userId, key);
      return { removed: (await reminding.remove(ctx.userId, input.id, [id])) > 0 };
    },
  });
  return [remind];
}

const RemindBody = z.object({ at: At });
const Which = z.object({ id: Id, reminder: Id });

export function reminderRoutes(store: TasksStore, reminding: Reminding): HttpRoute[] {
  return [
    {
      method: "POST",
      path: "/task/reminders",
      handler: async (request) => {
        const id = Id.safeParse(request.query["id"]);
        const body = RemindBody.safeParse(request.body);
        if (!id.success) return invalidRequest(id.error);
        if (!body.success) return invalidRequest(body.error);
        const task = await store.get(request.userId, id.data);
        if (!task) return NOT_FOUND;
        if ((await reminding.list(request.userId, task.id)) === null)
          return { status: 409, body: { error: "reminders_missing" } };
        return {
          status: 201,
          body: { id: await reminding.add(request.userId, task, body.data.at) },
        };
      },
    },
    {
      method: "DELETE",
      path: "/task/reminders",
      handler: async (request) => {
        const which = Which.safeParse(request.query);
        if (!which.success) return invalidRequest(which.error);
        if (!(await store.get(request.userId, which.data.id))) return NOT_FOUND;
        const removed = await reminding.remove(request.userId, which.data.id, [
          which.data.reminder,
        ]);
        return removed > 0 ? { status: 200, body: { deleted: true } } : NOT_FOUND;
      },
    },
  ];
}
