import type { SourceHandler } from "@mosaic/scheduler";

/** a run late by more than half the interval is skipped and logged, not made up (ADR-0023) */
export const jobFireHandler: SourceHandler = async (tx, fire) => {
  const job = await tx.job.findUnique({ where: { id: fire.key } });
  if (!job || job.userId !== fire.userId || job.status !== "active") return;
  const base = {
    userId: job.userId,
    jobId: job.id,
    trigger: "schedule",
    scheduledFor: fire.fireAt,
  };
  if (fire.intervalMs !== null && fire.lateMs > fire.intervalMs / 2) {
    await tx.jobRun.create({
      data: { ...base, status: "skipped", reason: "missed", finishedAt: fire.now },
    });
    return;
  }
  const busy = await tx.jobRun.findFirst({
    where: { jobId: job.id, status: { in: ["queued", "running"] } },
    select: { id: true },
  });
  if (busy) {
    await tx.jobRun.create({
      data: { ...base, status: "skipped", reason: "overlap", finishedAt: fire.now },
    });
    return;
  }
  await tx.jobRun.create({ data: base });
};
