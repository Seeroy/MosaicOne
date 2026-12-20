import { redactSecrets } from "@mosaic/agent";
import { type JobRow, type JobRunRow } from "@mosaic/jobs";
import { z } from "zod";
import { JobViewSchema, JobRunViewSchema } from "./jobs.schemas.ts";

export const excerpt = (value: unknown, chars: number): string =>
  value === null || value === undefined ? "" : redactSecrets(JSON.stringify(value)).slice(0, chars);

export type JobView = z.output<typeof JobViewSchema>;

export type RunView = z.output<typeof JobRunViewSchema>;

export const num = (value: { toNumber(): number } | null): number | null =>
  value === null ? null : value.toNumber();

export const toRunView = (row: JobRunRow): RunView => ({
  id: row.id,
  jobId: row.jobId,
  trigger: row.trigger === "manual" ? "manual" : "schedule",
  status: row.status,
  reason: row.reason,
  steps: row.steps,
  promptTokens: row.promptTokens,
  completionTokens: row.completionTokens,
  costRub: num(row.costRub),
  costUsd: num(row.costUsd),
  errorCode: row.errorCode,
  errorDetail: row.errorDetail,
  result: row.result,
  drafts: row.drafts,
  scheduledFor: row.scheduledFor,
  startedAt: row.startedAt,
  finishedAt: row.finishedAt,
  createdAt: row.createdAt,
});

export const auditShape = (job: JobRow): Record<string, unknown> => ({
  title: job.title,
  instruction: job.instruction,
  adjustments: job.adjustments,
  rrule: job.rrule,
  time: job.time,
  timeZone: job.timeZone,
  skipHolidays: job.skipHolidays,
  sources: job.sources.join(", "),
  delivery: job.delivery,
  format: job.format,
  paused: job.status === "paused",
  pausedUntil: job.pausedUntil,
  runBudgetRub: num(job.runBudgetRub),
  monthBudgetRub: num(job.monthBudgetRub),
});
