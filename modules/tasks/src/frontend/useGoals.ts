import { useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { localToday } from "./tasks-api.ts";

const GoalSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  done: z.boolean(),
  pinned: z.boolean(),
  dueOn: z.string().nullish(),
});

const GoalsSchema = z.object({
  date: z.string(),
  done: z.number(),
  total: z.number(),
  goals: z.array(GoalSchema),
});

export type Goal = z.output<typeof GoalSchema>;

export function useGoals(date: string = localToday()) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  return useQuery({
    queryKey: key("goals", date),
    queryFn: () => api.get("/goals", GoalsSchema, { date }),
  });
}
