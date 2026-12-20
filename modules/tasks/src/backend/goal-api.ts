import {
  callLine,
  defineTool,
  defineView,
  describeWhen,
  type HttpRoute,
  invalidRequest,
  NOT_FOUND,
  todayIn,
  type ToolDefinition,
} from "@mosaic/sdk";
import { z } from "zod";
import { LABELS } from "./call-words.ts";
import { shortDay } from "./dates.ts";
import type { Goal } from "./goals.ts";
import { MAX_GOALS } from "./goals.ts";
import { type GoalChange, type Goals, GoalsFull } from "./goals-service.ts";
import { summary, TaskNotFound } from "./present.ts";
import { Day, Id } from "./schemas.ts";
import type { TaskRow } from "./task-row.ts";

const Ids = z.array(Id).max(MAX_GOALS).default([]);

const SetInput = z
  .object({
    date: Day.optional().describe("Today when left out"),
    pin: Ids.describe("Task ids to make goals of the day"),
    remove: Ids.describe("Task ids to take out of the goals"),
    reset: Ids.describe("Task ids to leave to the automatic choice again"),
  })
  .refine((value) => value.pin.length + value.remove.length + value.reset.length > 0, {
    message: "Nothing to change",
  });

const changesOf = (input: z.output<typeof SetInput>): GoalChange[] => [
  ...input.pin.map((taskId): GoalChange => ({ taskId, state: "pinned" })),
  ...input.remove.map((taskId): GoalChange => ({ taskId, state: "removed" })),
  ...input.reset.map((taskId): GoalChange => ({ taskId, state: "auto" })),
];

const shown = (date: string, goals: ReadonlyArray<Goal<TaskRow>>) => ({
  date,
  done: goals.filter((goal) => goal.task.done).length,
  total: goals.length,
  goals: goals.map((goal) => ({ ...summary(goal.task), pinned: goal.pinned })),
});

export function goalTools(goals: Goals): ToolDefinition[] {
  const read = defineTool({
    name: "tasks.goals",
    label: LABELS.goals,
    summary: ({ input, ctx }) =>
      callLine(
        LABELS.goals,
        ctx.locale,
        describeWhen(input.date ?? todayIn(ctx.timeZone), ctx.timeZone, ctx.locale),
      ),
    description: `The goals of a day, at most ${MAX_GOALS}: pinned by the owner or picked by priority and due day`,
    kind: "read",
    lookup: true,
    input: z.object({ date: Day.optional() }),
    run: async ({ input, ctx }) => {
      const date = input.date ?? todayIn(ctx.timeZone);
      return shown(date, await goals.of(ctx.userId, date, ctx.timeZone));
    },
  });

  const set = defineTool({
    name: "tasks.set_goals",
    label: LABELS.setGoals,
    summary: ({ input, ctx }) =>
      callLine(
        LABELS.setGoals,
        ctx.locale,
        describeWhen(input.date ?? todayIn(ctx.timeZone), ctx.timeZone, ctx.locale),
      ),
    description:
      "Pin tasks as goals of a day, take them out, or leave them to the automatic choice. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: SetInput,
    run: async ({ input, ctx }) => {
      const date = input.date ?? todayIn(ctx.timeZone);
      await goals.change(ctx.userId, date, changesOf(input));
      return shown(date, await goals.of(ctx.userId, date, ctx.timeZone));
    },
    undo: async ({ input, ctx }) => ({
      restored: await goals.undo(ctx.userId, input.date ?? todayIn(ctx.timeZone)),
    }),
  });

  return [read, set];
}

export function goalView(goals: Goals) {
  return defineView({
    id: "tasks.goals",
    title: { ru: "Цели дня", en: "Goals of the day" },
    params: z.object({}),
    widget: { kind: "list", maxItems: MAX_GOALS },
    load: async ({ ctx }) => {
      const date = todayIn(ctx.timeZone);
      return { date, goals: await goals.of(ctx.userId, date, ctx.timeZone) };
    },
    render: ({ date, goals: list }, t) => ({
      type: "card",
      title: t("goals.title"),
      sub: `${list.filter((goal) => goal.task.done).length}/${list.length} · ${shortDay(date, t("view.locale"))}`,
      children:
        list.length === 0
          ? [{ type: "empty", title: t("goals.none") }]
          : [
              {
                type: "list",
                items: list.map((goal) => ({
                  type: "row",
                  title: goal.task.title,
                  ...(goal.task.done && { tone: "up", meta: t("view.ticked") }),
                  actions: [
                    {
                      type: "button",
                      label: t(goal.task.done ? "view.reopen" : "view.done"),
                      action: {
                        tool: "tasks.complete",
                        input: { id: goal.task.id, done: !goal.task.done },
                      },
                    },
                  ],
                })),
              },
            ],
    }),
  });
}

const Query = z.object({ date: Day.optional() });
const Body = z.object({ taskId: Id, state: z.enum(["pinned", "removed", "auto"]) });

export function goalRoutes(goals: Goals): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/goals",
      handler: async (request) => {
        const query = Query.safeParse(request.query);
        if (!query.success) return invalidRequest(query.error);
        const date = query.data.date ?? todayIn(request.timeZone);
        return {
          status: 200,
          body: shown(date, await goals.of(request.userId, date, request.timeZone)),
        };
      },
    },
    {
      method: "POST",
      path: "/goals",
      handler: async (request) => {
        const query = Query.safeParse(request.query);
        const body = Body.safeParse(request.body);
        if (!query.success) return invalidRequest(query.error);
        if (!body.success) return invalidRequest(body.error);
        const date = query.data.date ?? todayIn(request.timeZone);
        try {
          await goals.change(request.userId, date, [body.data]);
        } catch (error: unknown) {
          if (error instanceof TaskNotFound) return NOT_FOUND;
          if (error instanceof GoalsFull) return { status: 409, body: { error: "goals_full" } };
          throw error;
        }
        return {
          status: 200,
          body: shown(date, await goals.of(request.userId, date, request.timeZone)),
        };
      },
    },
  ];
}
