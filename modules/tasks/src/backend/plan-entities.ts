import { defineEntity, defineView, type ViewDefinition } from "@mosaic/sdk";
import type { PlanService } from "./plan-service.ts";
import { type DayPlan, DayPlanSchema, type WeekPlan, WeekPlanSchema } from "./plan-schemas.ts";
import { planStore } from "./plan-store.ts";
import { shortDay } from "./dates.ts";
import { SOURCED_CHANGED } from "./source-events.ts";
import type { TasksDb } from "./tasks-db.ts";

export const dayPlanEntity = (plan: PlanService) =>
  defineEntity<typeof DayPlanSchema, TasksDb>({
    name: "dayPlan",
    title: { ru: "План дня", en: "Day plan" },
    schema: DayPlanSchema,
    card: "tasks.plan-card",
    commit: async (ctx, payload, tx) => {
      await plan.apply(tx, ctx.userId, ctx.timeZone, payload);
      await plan.markAccepted(ctx.userId, payload.date);
      return { id: payload.date };
    },
  });

export const weekPlanEntity = () =>
  defineEntity<typeof WeekPlanSchema, TasksDb>({
    name: "weekPlan",
    title: { ru: "План недели", en: "Week plan" },
    schema: WeekPlanSchema,
    card: "tasks.week-card",
    // the runtime says it after the commit, for the modules some of the moved tasks are kept for
    events: { updated: SOURCED_CHANGED },
    commit: async (ctx, payload, tx) => {
      const changes = payload.days.flatMap((day) =>
        day.tasks.map((task) => ({ taskId: task.taskId, dueOn: day.date })),
      );
      await planStore.applyDue(tx, ctx.userId, changes);
      return { id: payload.from, updated: true };
    },
  });

export function planViews(): ViewDefinition[] {
  const day = defineView({
    id: "tasks.plan-card",
    title: { ru: "План дня", en: "Day plan" },
    params: DayPlanSchema,
    load: async ({ params }): Promise<DayPlan> => params,
    render: (plan, t) => ({
      type: "card",
      title: t("view.plan"),
      sub: shortDay(plan.date, t("view.locale")),
      children: [
        {
          type: "list",
          items: plan.blocks.map((block) => ({
            type: "row",
            title: block.title,
            meta: `${block.start}-${block.end}`,
          })),
        },
        ...(plan.unplaced.length === 0
          ? []
          : [
              { type: "text", text: t("view.unplaced") },
              {
                type: "list",
                items: plan.unplaced.slice(0, 10).map((task) => ({
                  type: "row",
                  title: task.title,
                  meta: t(`unplaced.${task.reason}`),
                  tone: "down",
                  actions: [
                    {
                      type: "button",
                      label: t("view.clearDue"),
                      action: { tool: "tasks.reschedule", input: { id: task.taskId, dueOn: null } },
                    },
                  ],
                })),
              },
            ]),
      ],
    }),
  });

  const week = defineView({
    id: "tasks.week-card",
    title: { ru: "План недели", en: "Week plan" },
    params: WeekPlanSchema,
    load: async ({ params }): Promise<WeekPlan> => params,
    render: (plan, t) => ({
      type: "card",
      title: t("view.weekPlan"),
      sub: shortDay(plan.from, t("view.locale")),
      children: [
        {
          type: "list",
          items: plan.days
            .filter((planned) => planned.tasks.length > 0)
            .map((planned) => ({
              type: "row",
              title: shortDay(planned.date, t("view.locale")),
              meta: planned.tasks.map((task) => task.title).join(" · "),
            })),
        },
        ...(plan.unplaced.length === 0
          ? []
          : [
              {
                type: "text",
                text: `${t("view.unplacedWeek")}: ${plan.unplaced.map((task) => task.title).join(", ")}`,
              },
            ]),
      ],
    }),
  });

  return [day, week];
}
