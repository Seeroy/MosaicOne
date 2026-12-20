import {
  JobDeliverySchema,
  JobFieldsSchema,
  JobFormatSchema,
  MAX_SOURCES,
  JobPatchSchema,
  MAX_ADJUSTMENTS_CHARS,
} from "@mosaic/jobs";
import { z } from "zod";

const LastRunSchema = z.object({
  id: z.uuid(),
  status: z.enum(["queued", "running", "completed", "failed", "stopped", "skipped"]),
  reason: z.string().nullable(),
  at: z.date(),
});

export const JobViewSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    instruction: z.string(),
    /** what the owner said about earlier results: it is added to what the agent is told */
    adjustments: z.string(),
    rrule: z.string(),
    /** `HH:mm` on the wall clock of `timeZone` */
    time: z.string(),
    timeZone: z.string(),
    /** a Monday to Friday schedule leaves out the Russian public holidays */
    skipHolidays: z.boolean(),
    modelRole: z.enum(["chat", "fast"]),
    sources: z.array(z.string()).max(MAX_SOURCES),
    delivery: JobDeliverySchema,
    format: JobFormatSchema,
    /** the chat of a job that delivers apart; null until the first delivery */
    chatId: z.uuid().nullable(),
    status: z.enum(["active", "paused"]),
    /** owner, failures or limit while paused */
    pauseReason: z.string().nullable(),
    /** the day the pause ends, `YYYY-MM-DD` in `timeZone`; null while active or paused with no date */
    pausedUntil: z.iso.date().nullable(),
    runBudgetRub: z.number().nullable(),
    monthBudgetRub: z.number().nullable(),
    /** what the runs of the current calendar month cost; unpriced calls add nothing */
    monthSpentRub: z.number(),
    consecutiveFailures: z.number().int(),
    nextRunAt: z.date().nullable(),
    lastRun: LastRunSchema.nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "Job" });

export const JobListSchema = z.object({ jobs: z.array(JobViewSchema) }).meta({ id: "JobList" });

export const JobRunViewSchema = z
  .object({
    id: z.uuid(),
    jobId: z.uuid(),
    trigger: z.enum(["schedule", "manual"]),
    status: z.enum(["queued", "running", "completed", "failed", "stopped", "skipped"]),
    /** why a run was skipped or stopped, or "nothing_new" for a run with nothing to tell */
    reason: z.string().nullable(),
    steps: z.number().int(),
    promptTokens: z.number().int(),
    completionTokens: z.number().int(),
    costRub: z.number().nullable(),
    costUsd: z.number().nullable(),
    errorCode: z.string().nullable(),
    errorDetail: z.string().nullable(),
    /** what the owner received, Markdown */
    result: z.string(),
    /** writes the run proposed that wait for a decision in the chat */
    drafts: z.number().int(),
    scheduledFor: z.date().nullable(),
    startedAt: z.date().nullable(),
    finishedAt: z.date().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "JobRun" });

export const JobRunListSchema = z
  .object({ runs: z.array(JobRunViewSchema) })
  .meta({ id: "JobRunList" });

export const JobRunDetailSchema = JobRunViewSchema.extend({
  /** the conversation the run worked in, with everything the agent said and did */
  conversationId: z.uuid().nullable(),
  /** the steps of the agent: the tools it called, newest last */
  toolCalls: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      title: z.string(),
      kind: z.string(),
      status: z.string(),
      /** the beginning of what the tool answered, secrets cut out */
      outputText: z.string(),
    }),
  ),
}).meta({ id: "JobRunDetail" });

export const CreateBodySchema = JobFieldsSchema.meta({ id: "CreateJob" });

export const PatchBodySchema = JobPatchSchema.refine((value) => Object.keys(value).length > 0, {
  message: "Nothing to change",
}).meta({ id: "UpdateJob" });

export const FeedbackBodySchema = z
  .object({
    kind: z.enum(["less", "more"]),
    note: z
      .string()
      .trim()
      .min(1)
      .max(MAX_ADJUSTMENTS_CHARS / 4)
      .optional(),
    /** the run the buttons under its message belong to: without a note its result says what is meant */
    jobRunId: z.uuid().optional(),
  })
  .refine((body) => body.note !== undefined || body.jobRunId !== undefined, {
    message: "A note or a run is required",
    path: ["note"],
  })
  .meta({ id: "JobFeedback" });

export const RunsQuery = z.object({ limit: z.coerce.number().int().min(1).max(100).default(30) });
