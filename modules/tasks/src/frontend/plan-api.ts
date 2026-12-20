import { useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { localToday } from "./tasks-api.ts";

const PlanStateSchema = z.object({
  date: z.string(),
  today: z.string(),
  blocks: z.array(
    z.object({
      taskId: z.uuid(),
      title: z.string(),
      done: z.boolean(),
      start: z.string(),
      end: z.string(),
    }),
  ),
  leftover: z.object({
    date: z.string(),
    tasks: z.array(z.object({ id: z.uuid(), title: z.string() })),
  }),
});

/** What `tasks.plan_day` answers, as far as the dialog reads it */
export const DayPlanSchema = z.object({
  date: z.string(),
  blocks: z.array(
    z.object({
      taskId: z.uuid(),
      title: z.string(),
      start: z.string(),
      end: z.string(),
      minutes: z.number(),
      estimated: z.boolean(),
    }),
  ),
  unplaced: z.array(
    z.object({
      taskId: z.uuid(),
      title: z.string(),
      minutes: z.number(),
      reason: z.enum(["day_off", "over_load", "no_room"]),
    }),
  ),
  busy: z.array(z.object({ start: z.string(), end: z.string(), title: z.string() })),
});

export type DayPlan = z.output<typeof DayPlanSchema>;

export function usePlanState(date: string = localToday()) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  return useQuery({
    queryKey: key("plan", date),
    queryFn: () => api.get("/plan", PlanStateSchema, { date }),
  });
}
