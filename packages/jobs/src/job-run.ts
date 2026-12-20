import type { Database } from "@mosaic/core";
import { runAsSystem } from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import { type JobFormat, JobFormatSchema } from "./schemas.ts";
import { JOB_SOURCE } from "./service.ts";

const RUN_INCLUDE = {
  job: true,
  user: { select: { language: true, timezone: true } },
} as const satisfies Prisma.JobRunInclude;

export type RunWithJob = Prisma.JobRunGetPayload<{ include: typeof RUN_INCLUDE }>;

export const loadRun = (prisma: Database, jobRunId: string): Promise<RunWithJob | null> =>
  runAsSystem(() => prisma.jobRun.findUnique({ where: { id: jobRunId }, include: RUN_INCLUDE }));

// rows written by an older version of the hub have a value nobody checked
export const formatOf = (job: { format: string }): JobFormat =>
  JobFormatSchema.catch("auto").parse(job.format);

export async function finishRun(
  prisma: Database,
  jobRunId: string,
  data: Prisma.JobRunUpdateInput,
): Promise<void> {
  await runAsSystem(() => prisma.jobRun.update({ where: { id: jobRunId }, data }));
}

export async function notifyOwner(
  prisma: Database,
  row: RunWithJob,
  title: string,
  body: string,
  type?: "job-result",
): Promise<void> {
  await runAsSystem(() =>
    prisma.notification.create({
      data: {
        userId: row.userId,
        source: JOB_SOURCE,
        title,
        body,
        ref: { jobId: row.jobId, jobRunId: row.id, ...(type && { type }) },
      },
    }),
  );
}
