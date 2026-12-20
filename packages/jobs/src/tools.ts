import { type CoreTool, defineCoreTool, grouped } from "@mosaic/agent";
import { type Database, fieldError } from "@mosaic/core";
import { isWeekdaysRule } from "@mosaic/scheduler";
import { z } from "zod";
import { describeChanges, describeJob, describeSchedule, runBudgetRow, textsOf } from "./cards.ts";
import { FEEDBACK_TOOL } from "./digest.ts";
import { JobFieldsSchema, JobPatchSchema, MAX_ADJUSTMENTS_CHARS } from "./schemas.ts";
import {
  addFeedback,
  checkSchedule,
  createJob,
  getJob,
  listJobs,
  runNow,
  updateJob,
} from "./service.ts";

const Previous = z.object({ previous: z.string() });

const UpdateInput = z.object({ jobId: z.uuid(), ...JobPatchSchema.shape });

/** changes to jobs always go through a card (ADR-0015) */
export function createJobTools(prisma: Database): CoreTool[] {
  const create = defineCoreTool({
    name: "jobs_create",
    label: { ru: "Новое задание", en: "New job" },
    description:
      "Create a scheduled job: a task you carry out by yourself on a schedule, for example 'every day at 9 send a digest of Habr articles about AI'. Describe the task completely in `instruction` (what to look for, where, how many items, the format), because a later run sees only that text. The schedule is `rrule` (FREQ=DAILY, FREQ=WEEKLY;BYDAY=MO,FR, FREQ=DAILY;INTERVAL=2) and `time` (HH:mm). A Monday to Friday rule (FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR) leaves out the Russian public holidays unless `skipHolidays` is false. The owner confirms with a card first. A job only reads and reports; any change it wants goes to the owner as a draft.",
    kind: "write",
    input: JobFieldsSchema,
    preview: async (input, context) => ({
      kind: "properties",
      rows: describeJob(input, context.locale),
    }),
    run: async (input, context) => {
      const job = await createJob(
        prisma,
        { userId: context.userId, timeZone: context.timeZone },
        input,
      );
      return { id: job.id, title: job.title, status: job.status };
    },
  });

  const list = defineCoreTool({
    name: "jobs_list",
    label: { ru: "Список заданий", en: "List jobs" },
    about: async ({ jobId }) => (jobId === undefined ? null : (await getJob(prisma, jobId)).title),
    description:
      "List the owner's scheduled jobs with their id, schedule, state and the last run. Use it before creating a job, to avoid a duplicate, and to find the id of the job the owner talks about. With `jobId` it also returns that job's task, feedback, sources and settings: read them before rewriting any of them.",
    kind: "read",
    input: z.object({ jobId: z.uuid().optional() }),
    run: async ({ jobId }, context) => {
      // a foreign or deleted id is told as such, not as an empty list
      if (jobId !== undefined) await getJob(prisma, jobId);
      const listed = (await listJobs(prisma)).filter(
        ({ job }) => jobId === undefined || job.id === jobId,
      );
      return {
        jobs: listed.map(({ job, schedule, lastRun }) => ({
          id: job.id,
          title: job.title,
          schedule: describeSchedule(job, context.locale),
          rrule: job.rrule,
          time: job.time,
          timeZone: job.timeZone,
          ...(isWeekdaysRule(job.rrule) && { skipHolidays: job.skipHolidays }),
          status: job.status,
          ...(job.pausedUntil !== null && { pausedUntil: job.pausedUntil }),
          nextRunAt: schedule && !schedule.done ? schedule.fireAt.toISOString() : null,
          lastRun: lastRun ? { status: lastRun.status, at: lastRun.createdAt.toISOString() } : null,
          ...(jobId !== undefined && {
            instruction: job.instruction,
            adjustments: job.adjustments,
            sources: job.sources,
            delivery: job.delivery,
            format: job.format,
            modelRole: job.modelRole,
            runBudgetRub: job.runBudgetRub?.toNumber() ?? null,
            monthBudgetRub: job.monthBudgetRub?.toNumber() ?? null,
          }),
        })),
      };
    },
  });

  const update = defineCoreTool({
    name: "jobs_update",
    label: { ru: "Изменить задание", en: "Change a job" },
    about: async ({ jobId, title }) => title ?? (await getJob(prisma, jobId)).title,
    description:
      'Change a scheduled job: its time or days, task, sources, delivery, format, model, budgets or feedback, or pause it (`paused: true`, or `pausedUntil: "YYYY-MM-DD"` for a pause that ends on that day) and switch it back on (`paused: false`). Pass `jobId` (from jobs_list) and only the fields that change; the days are `rrule` (FREQ=DAILY, FREQ=WEEKLY;BYDAY=MO,FR) and the time is `time` (HH:mm); `skipHolidays` says whether a Monday to Friday job leaves out the Russian public holidays. A pause without a date lasts until the job is switched on. The owner confirms with a card first.',
    kind: "write",
    input: UpdateInput,
    preview: async ({ jobId, ...patch }, context) => {
      const job = await getJob(prisma, jobId);
      checkSchedule(patch.rrule ?? job.rrule, patch.timeZone ?? job.timeZone);
      const changes = describeChanges(job, patch, context.locale);
      const texts = textsOf(context.locale);
      if (changes.length === 0) throw fieldError("jobId", texts.nothing);
      return { kind: "properties", rows: [{ label: texts.job, value: job.title }, ...changes] };
    },
    run: async ({ jobId, ...patch }) => {
      const { after } = await updateJob(prisma, jobId, patch);
      return { id: after.id, title: after.title, status: after.status };
    },
  });

  const run = defineCoreTool({
    name: "jobs_run_now",
    label: { ru: "Запустить задание", en: "Run a job now" },
    about: async ({ jobId }) => (await getJob(prisma, jobId)).title,
    description:
      "Run a scheduled job once right now, apart from its schedule, for example when the owner asks for today's digest early. Pass `jobId` from jobs_list. The run costs money, so the owner confirms with a card first. It is queued: the result arrives later where the job delivers, so do not wait for it or invent it.",
    kind: "write",
    input: z.object({ jobId: z.uuid() }),
    preview: async ({ jobId }, context) => {
      const job = await getJob(prisma, jobId);
      const texts = textsOf(context.locale);
      return {
        kind: "properties",
        rows: [
          { label: texts.job, value: job.title },
          { label: texts.run, value: texts.runNow },
          runBudgetRow(job.runBudgetRub?.toNumber() ?? null, context.locale),
        ],
      };
    },
    run: async ({ jobId }) => {
      const queued = await runNow(prisma, jobId);
      return { jobId, runId: queued.id, status: queued.status };
    },
  });

  const feedback = defineCoreTool({
    name: FEEDBACK_TOOL,
    label: { ru: "Учесть отзыв о задании", en: "Note feedback on a job" },
    about: async ({ jobId }) => (await getJob(prisma, jobId)).title,
    description:
      "Record what the owner said about the results of a scheduled job: `less` for 'not this', `more` for 'more like this'. The next run reads it.",
    kind: "write",
    reversible: true,
    input: z.object({
      jobId: z.uuid(),
      kind: z.enum(["less", "more"]),
      note: z
        .string()
        .trim()
        .min(1)
        .max(MAX_ADJUSTMENTS_CHARS / 4),
    }),
    run: async ({ jobId, kind, note }) => {
      const previous = (await getJob(prisma, jobId)).adjustments;
      const job = await addFeedback(prisma, jobId, kind, note);
      return { jobId, title: job.title, previous };
    },
    undo: async ({ jobId }, _context, output) => {
      await updateJob(prisma, jobId, { adjustments: Previous.parse(output).previous });
      return { undone: true };
    },
  });

  return grouped("jobs", [create, list, update, run, feedback]);
}
