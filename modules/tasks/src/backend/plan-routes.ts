import { addDays, type HttpRoute, invalidRequest, todayIn, utcToLocal } from "@mosaic/sdk";
import { z } from "zod";
import { dayBounds } from "./plan-time.ts";
import { type PlanService } from "./plan-service.ts";
import { Day } from "./schemas.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

const Query = z.object({ date: Day.optional() });

export function planRoutes(store: TasksStore, plan: PlanService): HttpRoute[] {
  return [
    {
      method: "GET",
      path: "/plan",
      handler: async (request) => {
        const query = Query.safeParse(request.query);
        if (!query.success) return invalidRequest(query.error);
        const today = todayIn(request.timeZone);
        const date = query.data.date ?? today;
        const clock = (instant: Date): string => utcToLocal(instant, request.timeZone).slice(11);
        const block = (task: TaskRow) =>
          task.plannedStart === null || task.plannedMinutes === null
            ? []
            : [
                {
                  taskId: task.id,
                  title: task.title,
                  done: task.done,
                  start: clock(task.plannedStart),
                  end: clock(new Date(task.plannedStart.getTime() + task.plannedMinutes * 60_000)),
                },
              ];
        const [from, to] = dayBounds(date, request.timeZone);
        const planned = await store.plannedBetween(request.userId, from, to);
        const yesterday = addDays(today, -1);
        const left = await plan.leftovers(request.userId, yesterday, request.timeZone);
        return {
          status: 200,
          body: {
            date,
            today,
            blocks: planned.flatMap(block),
            // what an earlier plan left open, asked about on the screens as the evening notification does
            leftover: { date: yesterday, tasks: left.map(({ id, title }) => ({ id, title })) },
          },
        };
      },
    },
  ];
}
