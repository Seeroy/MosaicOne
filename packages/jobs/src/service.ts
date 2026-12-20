import {
  AppError,
  CommonErrors,
  type Database,
  fieldError,
  runAsSystem,
  readLimits,
} from "@mosaic/core";
import type { Job, JobRun } from "@mosaic/db";
import {
  cancel,
  isTimeZone,
  nextLocalTime,
  nextRun,
  parseRule,
  schedule,
  status as scheduleStatus,
  type ScheduleStatus,
  utcToLocal,
} from "@mosaic/scheduler";
import { JobErrors } from "./errors.ts";
import { type JobFields, type JobPatch, MAX_ADJUSTMENTS_CHARS, MAX_JOBS } from "./schemas.ts";

/** The `scheduled_fire.source` of a job; the key is the job id */
export const JOB_SOURCE = "job";

export interface Owner {
  userId: string;
  /** the zone of the owner, the default for a job that names none */
  timeZone: string;
}

export type JobRow = Job;
export type JobRunRow = JobRun;

export function checkSchedule(rrule: string, timeZone: string): void {
  try {
    parseRule(rrule);
  } catch (error: unknown) {
    throw fieldError("rrule", error instanceof Error ? error.message : "Bad recurrence rule");
  }
  if (!isTimeZone(timeZone)) throw fieldError("timeZone", `Unknown time zone ${timeZone}`);
}

/** The calendar day of `now` where the job lives, `YYYY-MM-DD` */
const dayIn = (timeZone: string, now: Date): string => utcToLocal(now, timeZone).slice(0, 10);

/** the first day that fits the rule: a Monday rule must not fire tomorrow just because the time comes first */
async function place(prisma: Database, job: JobRow, now: Date): Promise<void> {
  const start = nextLocalTime(job.time, job.timeZone, now);
  const first = nextRun(
    {
      rrule: job.rrule,
      localStart: start,
      timeZone: job.timeZone,
      skipHolidays: job.skipHolidays,
    },
    new Date(now.getTime() - 1),
  );
  await schedule(prisma, {
    userId: job.userId,
    source: JOB_SOURCE,
    key: job.id,
    at: first ? utcToLocal(first, job.timeZone) : start,
    timeZone: job.timeZone,
    rrule: job.rrule,
    skipHolidays: job.skipHolidays,
    title: job.title,
  });
  await runAsSystem(() =>
    prisma.scheduledFire.updateMany({
      where: { source: JOB_SOURCE, key: job.id },
      data: { pausedAt: job.status === "paused" ? now : null },
    }),
  );
}

export async function createJob(
  prisma: Database,
  owner: Owner,
  fields: JobFields,
  now: Date = new Date(),
): Promise<JobRow> {
  const timeZone = fields.timeZone ?? owner.timeZone;
  checkSchedule(fields.rrule, timeZone);
  const limits = await readLimits(prisma, owner.userId);
  const limit = Math.min(MAX_JOBS, limits?.jobs ?? MAX_JOBS);
  const data = {
    userId: owner.userId,
    title: fields.title,
    instruction: fields.instruction,
    rrule: fields.rrule,
    time: fields.time,
    timeZone,
    skipHolidays: fields.skipHolidays,
    modelRole: fields.modelRole,
    sources: fields.sources,
    delivery: fields.delivery,
    format: fields.format,
    runBudgetRub: fields.runBudgetRub,
    monthBudgetRub: fields.monthBudgetRub,
  };
  const job = await prisma.$transaction(async (tx) => {
    // creations of one account line up here, so two at once cannot pass the limit
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${owner.userId}, 81))`;
    if ((await tx.job.count({ where: { userId: owner.userId } })) >= limit)
      throw new AppError(JobErrors.JOB_LIMIT_REACHED, { params: { limit } });
    return tx.job.create({ data });
  });
  await place(prisma, job, now);
  return job;
}

export async function getJob(prisma: Database, jobId: string): Promise<JobRow> {
  // the client is scoped to the owner, so a foreign id is not found like any missing one
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) throw new AppError(CommonErrors.NOT_FOUND);
  return job;
}

export async function updateJob(
  prisma: Database,
  jobId: string,
  patch: JobPatch,
  now: Date = new Date(),
): Promise<{ before: JobRow; after: JobRow }> {
  const before = await getJob(prisma, jobId);
  const timeZone = patch.timeZone ?? before.timeZone;
  const rrule = patch.rrule ?? before.rrule;
  checkSchedule(rrule, timeZone);
  const until = patch.pausedUntil;
  if (until && patch.paused === false)
    throw fieldError("pausedUntil", "A job cannot be switched on and paused at once");
  if (until && until <= dayIn(timeZone, now))
    throw fieldError("pausedUntil", "The pause ends on a day after today");
  const resumed = patch.paused === false && before.status === "paused";
  const paused = (patch.paused === true || Boolean(until)) && before.status === "active";
  // a date alone pauses; `paused` without a date makes an open pause of it
  const ends = patch.paused === false ? null : (until ?? (patch.paused ? null : undefined));
  const after = await prisma.job.update({
    where: { id: jobId },
    data: {
      ...(patch.title !== undefined && { title: patch.title }),
      ...(patch.instruction !== undefined && { instruction: patch.instruction }),
      ...(patch.adjustments !== undefined && { adjustments: patch.adjustments }),
      rrule,
      timeZone,
      ...(patch.time !== undefined && { time: patch.time }),
      ...(patch.skipHolidays !== undefined && { skipHolidays: patch.skipHolidays }),
      ...(patch.modelRole !== undefined && { modelRole: patch.modelRole }),
      ...(patch.sources !== undefined && { sources: patch.sources }),
      ...(patch.delivery !== undefined && { delivery: patch.delivery }),
      ...(patch.format !== undefined && { format: patch.format }),
      ...(patch.runBudgetRub !== undefined && { runBudgetRub: patch.runBudgetRub }),
      ...(patch.monthBudgetRub !== undefined && { monthBudgetRub: patch.monthBudgetRub }),
      ...((paused || until) && { status: "paused", pauseReason: "owner" }),
      ...(ends !== undefined && { pausedUntil: ends }),
      // a job the owner switches on again starts with a clean count of failures
      ...(resumed && { status: "active", pauseReason: null, consecutiveFailures: 0 }),
    },
  });
  const moved =
    after.time !== before.time ||
    after.rrule !== before.rrule ||
    after.timeZone !== before.timeZone ||
    after.skipHolidays !== before.skipHolidays ||
    after.title !== before.title;
  // a resumed job does not fire for the days it was off
  if (moved || resumed || paused) await place(prisma, after, now);
  return { before, after };
}

/** Switches on the jobs whose pause has reached its day; returns how many */
export async function resumeDue(prisma: Database, now: Date = new Date()): Promise<number> {
  const waiting = await runAsSystem(() =>
    prisma.job.findMany({ where: { status: "paused", pausedUntil: { not: null } } }),
  );
  let resumed = 0;
  for (const job of waiting) {
    if (job.pausedUntil === null || job.pausedUntil > dayIn(job.timeZone, now)) continue;
    // the owner may have changed the pause since it was read
    const { count } = await runAsSystem(() =>
      prisma.job.updateMany({
        where: { id: job.id, status: "paused", pausedUntil: job.pausedUntil },
        data: { status: "active", pauseReason: null, pausedUntil: null, consecutiveFailures: 0 },
      }),
    );
    if (count === 0) continue;
    await place(prisma, { ...job, status: "active", pausedUntil: null }, now);
    resumed += 1;
  }
  return resumed;
}

export async function deleteJob(prisma: Database, jobId: string): Promise<JobRow> {
  const job = await getJob(prisma, jobId);
  await cancel(prisma, { userId: job.userId, source: JOB_SOURCE, key: job.id });
  await prisma.job.delete({ where: { id: jobId } });
  return job;
}

/** Queues a run for now, apart from the schedule; one that is already waiting or going is not doubled */
export async function runNow(
  prisma: Database,
  jobId: string,
  now: Date = new Date(),
): Promise<JobRunRow> {
  const job = await getJob(prisma, jobId);
  const busy = await prisma.jobRun.findFirst({
    where: { jobId, status: { in: ["queued", "running"] } },
    select: { id: true },
  });
  if (busy) throw new AppError(JobErrors.JOB_ALREADY_RUNNING);
  return prisma.jobRun.create({
    data: { userId: job.userId, jobId, trigger: "manual", scheduledFor: now },
  });
}

export interface JobListing {
  job: JobRow;
  schedule: ScheduleStatus | null;
  lastRun: JobRunRow | null;
}

export async function listJobs(prisma: Database): Promise<JobListing[]> {
  const jobs = await prisma.job.findMany({
    orderBy: { createdAt: "asc" },
    include: { runs: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (jobs.length === 0) return [];
  const first = jobs[0];
  const statuses = await scheduleStatus(prisma, {
    userId: first?.userId ?? "",
    source: JOB_SOURCE,
    keys: jobs.map((job) => job.id),
  });
  return jobs.map(({ runs, ...job }) => ({
    job,
    schedule: statuses.get(job.id) ?? null,
    lastRun: runs[0] ?? null,
  }));
}

export async function listRuns(
  prisma: Database,
  jobId: string,
  limit: number,
): Promise<JobRunRow[]> {
  await getJob(prisma, jobId);
  return prisma.jobRun.findMany({ where: { jobId }, orderBy: { createdAt: "desc" }, take: limit });
}

const FEEDBACK_LABEL = {
  less: "Not this, avoid or change",
  more: "More like this",
} as const;

export type FeedbackKind = keyof typeof FEEDBACK_LABEL;

/** "Not this" and "more like this" become a line of the job's adjustments, which the next run reads (ADR-0015) */
export async function addFeedback(
  prisma: Database,
  jobId: string,
  kind: FeedbackKind,
  note: string,
): Promise<JobRow> {
  const job = await getJob(prisma, jobId);
  const line = `- ${FEEDBACK_LABEL[kind]}: ${note.trim().replace(/\s+/g, " ")}`;
  let next = job.adjustments === "" ? line : `${job.adjustments}\n${line}`;
  // the oldest lines go first: what the owner said last matters most
  while (next.length > MAX_ADJUSTMENTS_CHARS && next.includes("\n"))
    next = next.slice(next.indexOf("\n") + 1);
  return prisma.job.update({
    where: { id: jobId },
    data: { adjustments: next.slice(-MAX_ADJUSTMENTS_CHARS) },
  });
}
