import { ENTITY_REF_TYPE, isLocalDateTime, isTimeZone, refType } from "@mosaic/sdk";
import { z } from "zod";

export const Id = z.uuid();
const Text = z.string().trim().min(1).max(500);
const At = z
  .string()
  .refine(isLocalDateTime, "A time looks like 2026-12-03T10:00, wall-clock time with no offset")
  // forms draw a date and time control for it
  .meta({ format: "local-date-time" });
const Zone = z.string().refine(isTimeZone, "Unknown time zone");
export const Minutes = z.number().int().min(1).max(10_080);

const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
const FREQ = { day: "DAILY", week: "WEEKLY", month: "MONTHLY", year: "YEARLY" } as const;

const Repeat = z
  .object({
    every: z.enum(["day", "week", "month", "year"]),
    interval: z.number().int().min(1).max(366).default(1),
    weekdays: z.array(z.enum(WEEKDAYS)).max(7).optional().describe("Only with every=week"),
  })
  .refine((value) => value.weekdays === undefined || value.every === "week", {
    message: "weekdays go with every=week only",
  });

export type RepeatInput = z.output<typeof Repeat>;

/** The structured repeat as the RRULE subset the scheduler accepts */
export const toRule = (repeat: RepeatInput): string =>
  [
    `FREQ=${FREQ[repeat.every]}`,
    ...(repeat.interval > 1 ? [`INTERVAL=${repeat.interval}`] : []),
    ...(repeat.weekdays && repeat.weekdays.length > 0
      ? [`BYDAY=${repeat.weekdays.join(",")}`]
      : []),
  ].join(";");

const Ref = z
  .object({
    module: z.string().max(100).describe("The id of the module that owns the thing, mosaic.tasks"),
    entity: z.string().max(60).describe("The kind of thing in that module, such as task"),
    id: z.string().min(1).max(200),
  })
  .refine((ref) => ENTITY_REF_TYPE.test(refType(ref.module, ref.entity)), {
    message: "A ref names a module id such as mosaic.tasks and an entity such as task",
  });

export const CreateForArgs = z.object({
  ref: Ref,
  title: Text,
  at: At,
  repeat: Repeat.optional(),
  /** false when the owner asked for it, such as a reminder they put on a task */
  automatic: z.boolean().default(true),
});

export const AboutArgs = z.object({ ref: Ref });

export const ByIdsArgs = AboutArgs.extend({ ids: z.array(Id).max(100) });

export const CopyArgs = AboutArgs.extend({ to: Ref, days: z.number().int().min(1).max(3660) });

export const CreateInput = z.object({
  text: Text.describe("What to remind about, in the user's language, short"),
  at: At.describe("When: wall-clock time in the user's time zone, YYYY-MM-DDTHH:mm, no offset"),
  repeat: Repeat.optional(),
  ref: Ref.optional().describe(
    "Only when the reminder is about a thing you looked up in a module: it lets the owner open it",
  ),
});

export const RescheduleInput = z.object({
  id: Id,
  at: At,
  repeat: Repeat.nullable()
    .optional()
    .describe("A new repeat, or null to stop repeating; omit to keep it"),
});

export const BodyCreate = z.object({
  text: Text,
  at: At,
  timeZone: Zone,
  repeat: Repeat.optional(),
});

export const BodyPatch = z.object({
  text: Text.optional(),
  at: At.optional(),
  repeat: Repeat.nullable().optional(),
  snoozeMinutes: Minutes.optional(),
  done: z.boolean().optional(),
});
