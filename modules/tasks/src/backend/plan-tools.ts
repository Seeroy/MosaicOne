import {
  callLine,
  defineTool,
  describeWhen,
  type ToolDefinition,
  addDays,
  todayIn,
} from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { z } from "zod";
import { LABELS } from "./call-words.ts";
import { dayBounds } from "./plan-time.ts";
import { type PlanService } from "./plan-service.ts";
import { AcceptInput, CarryInput, PlanDayInput } from "./plan-schemas.ts";
import { planStore } from "./plan-store.ts";
import { short } from "./present.ts";
import { Day } from "./schemas.ts";
import type { TasksDb } from "./tasks-db.ts";

export function planTools(db: Kysely<TasksDb>, plan: PlanService): ToolDefinition[] {
  const day = defineTool({
    name: "tasks.plan_day",
    label: LABELS.planDay,
    summary: ({ input, ctx }) =>
      callLine(
        LABELS.planDay,
        ctx.locale,
        describeWhen(input.date ?? todayIn(ctx.timeZone), ctx.timeZone, ctx.locale),
      ),
    description:
      "Lay the tasks of a day into its free time, around the calendar. Writes nothing: the plan waits as a draft the owner accepts. Tell the owner what did not fit",
    kind: "read",
    input: PlanDayInput,
    run: async ({ input, ctx }) => {
      const { draft, ...request } = input;
      const result = await plan.day({ userId: ctx.userId, timeZone: ctx.timeZone, ...request });
      if (!draft || result.blocks.length === 0) return result;
      return { ...result, draftId: await plan.propose(ctx.userId, "dayPlan", result) };
    },
  });

  const week = defineTool({
    name: "tasks.plan_week",
    label: LABELS.planWeek,
    description:
      "Spread the tasks due within seven days over those days, by free time and the daily norm. Writes nothing: the plan waits as a draft; accepting it moves due days",
    kind: "read",
    input: z.object({
      from: Day.optional().describe("The first of the seven days; today when left out"),
      draft: z.boolean().default(true),
    }),
    run: async ({ input, ctx }) => {
      const result = await plan.week({
        userId: ctx.userId,
        timeZone: ctx.timeZone,
        from: input.from,
      });
      if (!input.draft || result.days.every((each) => each.tasks.length === 0)) return result;
      return { ...result, draftId: await plan.propose(ctx.userId, "weekPlan", result) };
    },
  });

  const accept = defineTool({
    name: "tasks.accept_plan",
    label: LABELS.acceptPlan,
    summary: ({ input, ctx }) =>
      callLine(LABELS.acceptPlan, ctx.locale, describeWhen(input.date, ctx.timeZone, ctx.locale)),
    description:
      "Put the blocks of a day plan on the calendar, replacing the open blocks of that day. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: AcceptInput,
    run: async ({ input, ctx }) => {
      const before = await db
        .transaction()
        .execute((tx) => plan.apply(tx, ctx.userId, ctx.timeZone, input));
      await plan.keep(ctx.userId, `plan-undo:${input.date}`, before);
      await plan.markAccepted(ctx.userId, input.date);
      await plan.discard(ctx.userId, "dayPlan");
      return { date: input.date, blocks: input.blocks.length };
    },
    undo: async ({ input, ctx }) => ({
      restored: await plan.restore(ctx.userId, `plan-undo:${input.date}`),
    }),
  });

  const clear = defineTool({
    name: "tasks.clear_plan",
    label: LABELS.clearPlan,
    summary: ({ input, ctx }) =>
      callLine(LABELS.clearPlan, ctx.locale, describeWhen(input.date, ctx.timeZone, ctx.locale)),
    description: "Take the open blocks of a day off the plan; the tasks stay. Can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ date: Day }),
    run: async ({ input, ctx }) => {
      const [from, to] = dayBounds(input.date, ctx.timeZone);
      const before = await db
        .transaction()
        .execute((tx) => planStore.applyDay(tx, ctx.userId, from, to, []));
      await plan.keep(ctx.userId, `clear-undo:${input.date}`, before);
      return { date: input.date, cleared: before.length };
    },
    undo: async ({ input, ctx }) => ({
      restored: await plan.restore(ctx.userId, `clear-undo:${input.date}`),
    }),
  });

  const carry = defineTool({
    name: "tasks.carry_over",
    label: LABELS.carryOver,
    summary: ({ input, ctx }) =>
      callLine(
        input.action === "clear" ? LABELS.dropDue : LABELS.carryOver,
        ctx.locale,
        describeWhen(input.date, ctx.timeZone, ctx.locale),
      ),
    description:
      "What was planned and not done: move it to the next day (action=tomorrow) or drop its due day (action=clear). Can be undone",
    kind: "write",
    reversible: true,
    input: CarryInput,
    run: async ({ input, ctx }) => {
      const [, to] = dayBounds(input.date, ctx.timeZone);
      const today = todayIn(ctx.timeZone);
      const next = addDays(input.date, 1);
      // asked about a day long gone, the work goes to today and not into the past
      const dueOn = input.action === "clear" ? null : next > today ? next : today;
      const before = await db
        .transaction()
        .execute((tx) => planStore.carryOver(tx, ctx.userId, to, dueOn));
      await plan.keep(ctx.userId, `carry-undo:${input.date}`, before);
      await plan.moved(ctx.userId, before);
      return {
        moved: before.length,
        dueOn,
        tasks: (
          await plan.titles(
            ctx.userId,
            before.map((entry) => entry.id),
          )
        ).map((title) => short(title)),
      };
    },
    undo: async ({ input, ctx }) => ({
      restored: await plan.restore(ctx.userId, `carry-undo:${input.date}`),
    }),
  });

  return [day, week, accept, clear, carry];
}
