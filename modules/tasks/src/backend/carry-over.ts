import { defineAutomation, type ModuleCtx, todayIn } from "@mosaic/sdk";
import type { PlanService } from "./plan-service.ts";
import { short } from "./present.ts";

const NAMED = 5;

const words = (locale: string) =>
  locale === "en"
    ? {
        title: (count: number) => `Planned and not done: ${count}`,
        more: (count: number) => `...and ${count} more`,
        tomorrow: "All to tomorrow",
        review: "One by one",
        clear: "Drop the due day",
      }
    : {
        title: (count: number) => `Из плана не сделано: ${count}`,
        more: (count: number) => `...и ещё ${count}`,
        tomorrow: "Всё на завтра",
        review: "Разобрать по одной",
        clear: "Снять срок",
      };

/** In the evening of a day with an accepted plan, asks what to do with the blocks that stayed open */
export function carryOver(ctx: ModuleCtx, plan: PlanService) {
  return defineAutomation({
    key: "carry-over",
    title: { ru: "Вечерний перенос несделанного", en: "Evening carry-over" },
    trigger: { cron: "30 20 * * *" },
    run: async ({ ctx: run }) => {
      const date = todayIn(run.timeZone);
      if ((await ctx.kv.get(run.userId, `plan:${date}`)) !== true) return { asked: 0 };
      // with the evening brief on, the question goes into it instead of a separate message
      if (await ctx.brief.scheduled(run.userId, "evening")) return { asked: 0 };
      const left = await plan.leftovers(run.userId, date, run.timeZone);
      if (left.length === 0) return { asked: 0 };
      const text = words(run.locale);
      const lines = left.slice(0, NAMED).map((task) => short(task.title));
      if (left.length > NAMED) lines.push(text.more(left.length - NAMED));
      await ctx.notify.send({
        userId: run.userId,
        key: "carry-over",
        title: text.title(left.length),
        body: lines.join("\n"),
        actions: [
          { label: text.tomorrow, tool: "tasks.carry_over", input: { date, action: "tomorrow" } },
          { label: text.review, navigate: "/m/tasks" },
          { label: text.clear, tool: "tasks.carry_over", input: { date, action: "clear" } },
        ],
      });
      return { asked: left.length };
    },
  });
}
