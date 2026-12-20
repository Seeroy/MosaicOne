import { z } from "zod";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** each job spends money on a schedule, so the cap is small */
export const MAX_JOBS = 30;
/** Failed runs in a row after which a job pauses itself (ADR-0015) */
export const FAILURES_TO_PAUSE = 3;
/** A job is a few calls on a small task: far fewer steps than a chat answer may take */
export const JOB_MAX_STEPS = 16;
export const MAX_ADJUSTMENTS_CHARS = 2000;
/** What the answer must be when there is nothing new: no message is sent for such a run */
export const NO_UPDATE = "[NO_UPDATE]";

const Rub = z.number().positive().max(100_000);

export const MAX_SOURCES = 20;
/** `main` is the main conversation, `chat` a conversation of the job's own */
export const JOB_DELIVERIES = ["main", "chat"] as const;
/** `auto` leaves the shape of the result to the model */
export const JOB_FORMATS = ["auto", "digest", "text", "file"] as const;

export const JobDeliverySchema = z.enum(JOB_DELIVERIES);
export const JobFormatSchema = z.enum(JOB_FORMATS);

export type JobFormat = z.output<typeof JobFormatSchema>;

const Sources = z.array(z.string().trim().min(1).max(300)).max(MAX_SOURCES);

/** Defaults keep a job that was described in a hurry from becoming an expensive habit */
const DEFAULT_RUN_BUDGET_RUB = 20;
const DEFAULT_MONTH_BUDGET_RUB = 500;

export const JobFieldsSchema = z.object({
  title: z.string().trim().min(1).max(120),
  instruction: z.string().trim().min(1).max(4000),
  /** a subset of RRULE: FREQ, INTERVAL and BYDAY for weekly rules, e.g. `FREQ=DAILY` or `FREQ=WEEKLY;BYDAY=MO,FR` */
  rrule: z.string().trim().min(1).max(200),
  /** the wall-clock time of day, `HH:mm`, in the time zone of the job */
  time: z.string().regex(TIME_PATTERN),
  /** a Monday to Friday schedule leaves out the Russian public holidays; no effect on other rules */
  skipHolidays: z.boolean().default(true),
  /** IANA name; the owner's own zone when left out */
  timeZone: z.string().trim().min(1).max(64).optional(),
  /** which model role works on the runs; `fast` falls back to `chat` while no model is assigned to it */
  modelRole: z.enum(["chat", "fast"]).default("chat"),
  /** where to look: addresses of sites and feeds, or names of sources */
  sources: Sources.default([]),
  /** where the result goes: the main conversation, or a conversation of the job's own */
  delivery: JobDeliverySchema.default("main"),
  /** what the result looks like: a digest with buttons, plain text, a file in the library, or the model's choice */
  format: JobFormatSchema.default("auto"),
  /** the most one run may cost in roubles, null for no limit */
  runBudgetRub: Rub.nullable().default(DEFAULT_RUN_BUDGET_RUB),
  /** the most the runs of one calendar month may cost in roubles, null for no limit */
  monthBudgetRub: Rub.nullable().default(DEFAULT_MONTH_BUDGET_RUB),
});

export type JobFields = z.output<typeof JobFieldsSchema>;

export const JobPatchSchema = z
  .object({
    title: JobFieldsSchema.shape.title,
    instruction: JobFieldsSchema.shape.instruction,
    rrule: JobFieldsSchema.shape.rrule,
    time: JobFieldsSchema.shape.time,
    timeZone: JobFieldsSchema.shape.timeZone.unwrap(),
    skipHolidays: JobFieldsSchema.shape.skipHolidays.unwrap(),
    modelRole: JobFieldsSchema.shape.modelRole.unwrap(),
    sources: Sources,
    delivery: JobDeliverySchema,
    format: JobFormatSchema,
    runBudgetRub: Rub.nullable(),
    monthBudgetRub: Rub.nullable(),
    adjustments: z.string().max(MAX_ADJUSTMENTS_CHARS),
    paused: z.boolean(),
    /** pauses until this day of the job's time zone, when it runs again; null drops the date */
    pausedUntil: z.iso.date().nullable(),
  })
  .partial();

export type JobPatch = z.output<typeof JobPatchSchema>;
