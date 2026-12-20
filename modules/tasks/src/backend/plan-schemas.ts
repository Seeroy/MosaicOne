import { z } from "zod";
import { Day, Id } from "./schemas.ts";

const Clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Minutes = z.number().int().min(5).max(1440);
const Name = z.string().max(300);

const BlockSchema = z.object({
  taskId: Id,
  title: Name,
  start: Clock,
  end: Clock,
  minutes: Minutes,
  /** the task had an estimate of its own */
  estimated: z.boolean(),
});

export const DayPlanSchema = z.object({
  date: Day,
  blocks: z.array(BlockSchema).max(100),
  unplaced: z
    .array(
      z.object({
        taskId: Id,
        title: Name,
        minutes: z.number().int(),
        estimated: z.boolean(),
        reason: z.enum(["day_off", "over_load", "no_room"]),
      }),
    )
    .max(500),
  busy: z.array(z.object({ start: Clock, end: Clock, title: Name })).max(200),
});

const WeekTask = z.object({ taskId: Id, title: Name, minutes: z.number().int() });

export const WeekPlanSchema = z.object({
  from: Day,
  days: z.array(z.object({ date: Day, tasks: z.array(WeekTask).max(100) })).max(7),
  unplaced: z.array(WeekTask).max(500),
});

export const AcceptInput = z.object({
  date: Day,
  blocks: z
    .array(z.object({ taskId: Id, start: Clock, minutes: Minutes }))
    .min(1)
    .max(100),
});

export const PlanDayInput = z.object({
  date: Day.optional().describe("The day to plan; today when left out"),
  from: Clock.optional().describe("Plan nothing before this time, e.g. 14:00"),
  order: z.array(Id).max(100).optional().describe("Task ids to place first, in this order"),
  estimates: z
    .array(z.object({ taskId: Id, minutes: Minutes }))
    .max(100)
    .optional()
    .describe("Your guesses for tasks without an estimate"),
  draft: z
    .boolean()
    .default(true)
    .describe("Leave true: the plan waits as a draft the owner accepts"),
});

export const CarryInput = z.object({
  date: Day.describe("Blocks on this day and before it that are not done"),
  action: z.enum(["tomorrow", "clear"]).describe("Due the day after `date`, or no due day"),
});

export type DayPlan = z.output<typeof DayPlanSchema>;
export type WeekPlan = z.output<typeof WeekPlanSchema>;
