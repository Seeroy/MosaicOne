import { budgetWindows, spentBySource } from "@mosaic/agent";
import { aiUnavailableReason } from "@mosaic/agent/ai-state";
import { type Database, runAsSystem } from "@mosaic/core";
import type { RunWithJob } from "./job-run.ts";
import type { LimitReason } from "./runner-texts.ts";
import { JOB_SOURCE } from "./service.ts";

/** Which limit stops this run before it starts: the owner's day and period (spec 11.5), then the job's month */
export async function limitReached(
  prisma: Database,
  row: RunWithJob,
  now: Date,
): Promise<LimitReason | null> {
  const { job, user } = row;
  const unavailable = await runAsSystem(() =>
    aiUnavailableReason(prisma, row.userId, user.timezone, now),
  );
  if (unavailable === "disabled" || unavailable === "not_configured") return "ai_unavailable";
  if (unavailable !== null) return unavailable;
  if (job.monthBudgetRub !== null) {
    const month = budgetWindows("month", user.timezone, now);
    const spent = await spentBySource(
      prisma,
      row.userId,
      `${JOB_SOURCE}:${job.id}`,
      month.periodStart,
      month.periodEnd,
    );
    if (spent >= job.monthBudgetRub.toNumber()) return "limit_job_month";
  }
  return null;
}
