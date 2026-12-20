import { MAX_PLAN_STEPS } from "@mosaic/agent";
import { z } from "zod";

// The limits of a background task (ADR-0051, spec 6.14)

/** Active and paused tasks together: each one spends money on its own */
export const MAX_UNFINISHED_TASKS = 3;
export const DEFAULT_MAX_RUNS = 30;
export const MAX_RUNS_CAP = 100;
export const MIN_TIME_LIMIT_MINUTES = 10;
export const MAX_TIME_LIMIT_MINUTES = 7 * 24 * 60;
const MIN_BUDGET_RUB = 1;
export const MAX_BUDGET_RUB = 10_000;
export const DEFAULT_REPORT_EVERY_MINUTES = 30;
const MIN_REPORT_EVERY_MINUTES = 5;
const MAX_REPORT_EVERY_MINUTES = 24 * 60;
/** Runs in a row that close no step and propose nothing new before the task pauses */
export const STALLS_TO_PAUSE = 3;
export const TASK_FAILURES_TO_PAUSE = 3;
/** One run is a short piece of the work, not the whole of it */
export const TASK_RUN_STEPS = 12;
export const TASK_RUN_TIMEOUT_MS = 10 * 60 * 1000;
export const MAX_NOTES_CHARS = 6000;
export const MAX_SUMMARY_CHARS = 1500;

export const TASK_REASONS = [
  "owner",
  "decision",
  "no_progress",
  "failures",
  "ai_unavailable",
  "budget",
  "time",
  "runs",
] as const;
export const TaskReasonSchema = z.enum(TASK_REASONS);
export type TaskReason = z.output<typeof TaskReasonSchema>;

const Goal = z.string().trim().min(1).max(4000);

export const TaskFieldsSchema = z.object({
  /** a short name; made of the goal when left out */
  title: z.string().trim().min(1).max(120).optional(),
  goal: Goal,
  /** the criterion by which the task counts as done */
  doneWhen: z.string().trim().min(1).max(1000),
  /** the most the task may spend on the model, in roubles */
  budgetRub: z.number().min(MIN_BUDGET_RUB).max(MAX_BUDGET_RUB),
  /** how long it may go on, pauses not counted */
  timeLimitMinutes: z.number().int().min(MIN_TIME_LIMIT_MINUTES).max(MAX_TIME_LIMIT_MINUTES),
  maxRuns: z.number().int().min(1).max(MAX_RUNS_CAP).default(DEFAULT_MAX_RUNS),
  reportEveryMinutes: z
    .number()
    .int()
    .min(MIN_REPORT_EVERY_MINUTES)
    .max(MAX_REPORT_EVERY_MINUTES)
    .default(DEFAULT_REPORT_EVERY_MINUTES),
  /** a first plan; without one the first run makes it */
  steps: z.array(z.string().trim().min(1).max(300)).max(MAX_PLAN_STEPS).optional(),
});

export type TaskFields = z.output<typeof TaskFieldsSchema>;

export const titleOfGoal = (goal: string): string => {
  const line = goal.replace(/\s+/g, " ").trim();
  return line.length <= 60 ? line : `${line.slice(0, 57).trimEnd()}...`;
};
