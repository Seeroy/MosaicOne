import { isLocalDateTime, isTimeZone, parseRule } from "@mosaic/scheduler";
import { z } from "zod";

export const MAX_CALENDARS = 20;
export const MAX_EVENTS = 20_000;
/** The longest period one listing covers: a year view and a bit of margin */
export const MAX_RANGE_DAYS = 400;
const MAX_REMINDERS = 5;
/** Four weeks in minutes */
const MAX_REMINDER_MINUTES = 40_320;

export const CALENDAR_COLORS = [
  "amber",
  "rose",
  "orange",
  "lime",
  "emerald",
  "teal",
  "sky",
  "indigo",
  "violet",
  "slate",
] as const;

export const LocalDateTimeSchema = z.string().refine(isLocalDateTime, {
  message: "Expected a date and time like 2026-12-03T10:00",
});

export const LocalDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => isLocalDateTime(`${value}T00:00`), {
    message: "Expected a date like 2026-12-03",
  });

export const CalendarFieldsSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.enum(CALENDAR_COLORS).default("amber"),
  /** new events land here when no calendar is named */
  isDefault: z.boolean().default(false),
});

export type CalendarFields = z.output<typeof CalendarFieldsSchema>;

export const CalendarPatchSchema = CalendarFieldsSchema.partial();

export type CalendarPatch = z.output<typeof CalendarPatchSchema>;

export const EntityRefSchema = z.object({
  /** what the event is about, e.g. "tasks.task" */
  type: z.string().trim().min(1).max(60),
  id: z.string().trim().min(1).max(120),
});

const RruleSchema = z
  .string()
  .trim()
  .min(1)
  .max(300)
  .refine(
    (value) => {
      try {
        parseRule(value);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Not a supported recurrence rule" },
  );

const ReminderSchema = z.number().int().min(-1439).max(MAX_REMINDER_MINUTES);

// the fields without defaults: a patch built from them must not fill in what the caller left out
const Field = {
  calendarId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(4000),
  location: z.string().trim().max(300),
  allDay: z.boolean(),
  /** `YYYY-MM-DDTHH:mm` on the wall clock of `timeZone`; a date `YYYY-MM-DD` for an all-day event */
  start: z.string(),
  /** the same, and for an all-day event the last day, inclusive */
  end: z.string(),
  /** IANA name; the owner's own zone when left out */
  timeZone: z.string().trim().min(1).max(64),
  /** RRULE: FREQ, INTERVAL, BYDAY (weekly), COUNT or UNTIL; null for a single event */
  rrule: RruleSchema.nullable(),
  busy: z.boolean(),
  /** minutes before the start; all-day events count from 00:00, so -540 is 9:00 that morning */
  reminders: z.array(ReminderSchema).max(MAX_REMINDERS),
  ref: EntityRefSchema.nullable(),
};

const EventShape = {
  ...Field,
  calendarId: Field.calendarId.optional(),
  notes: Field.notes.default(""),
  location: Field.location.default(""),
  allDay: Field.allDay.default(false),
  timeZone: Field.timeZone.optional(),
  rrule: Field.rrule.default(null),
  busy: Field.busy.default(true),
  reminders: Field.reminders.default([]),
  ref: Field.ref.default(null),
};

/** What the dates must look like and how they relate: one place for the form, the api and the agent */
function checkEventTimes(
  value: { allDay: boolean; start: string; end: string; timeZone?: string | undefined },
  context: z.RefinementCtx,
): void {
  const issue = (path: string, message: string): void => {
    context.addIssue({ code: "custom", path: [path], message });
  };
  if (value.timeZone !== undefined && !isTimeZone(value.timeZone))
    issue("timeZone", `Unknown time zone ${value.timeZone}`);
  const valid = value.allDay
    ? LocalDateSchema.safeParse(value.start).success && LocalDateSchema.safeParse(value.end).success
    : isLocalDateTime(value.start) && isLocalDateTime(value.end);
  if (!valid) {
    issue("start", value.allDay ? "Expected dates like 2026-12-03" : "Expected 2026-12-03T10:00");
    return;
  }
  if (value.allDay ? value.end < value.start : value.end <= value.start)
    issue("end", "The end is before the start");
}

export const EventFieldsSchema = z.object(EventShape).superRefine(checkEventTimes);

export type EventFields = z.output<typeof EventFieldsSchema>;

/** `this` changes one occurrence of a repeating event, `all` the whole series */
export const EventScopeSchema = z.enum(["all", "this"]);

export const EventPatchSchema = z
  .object({
    ...z.object(Field).partial().shape,
    scope: EventScopeSchema.default("all"),
    /** where the rule put the occurrence (`recurrenceId` of a listing) when `scope` is `this` */
    occurrence: LocalDateTimeSchema.optional(),
  })
  .superRefine((value, context) => {
    if (value.scope === "this" && value.occurrence === undefined)
      context.addIssue({ code: "custom", path: ["occurrence"], message: "Name the occurrence" });
    if (value.scope === "this") {
      for (const key of [
        "rrule",
        "reminders",
        "calendarId",
        "timeZone",
        "allDay",
        "busy",
        "ref",
      ] as const) {
        if (value[key] !== undefined)
          context.addIssue({
            code: "custom",
            path: [key],
            message: "One occurrence changes only its title, time, place and notes",
          });
      }
    }
    // the shape of the times depends on the stored event, so the service checks them against it
    if ((value.start === undefined) !== (value.end === undefined))
      context.addIssue({
        code: "custom",
        path: ["end"],
        message: "Change the start and the end together",
      });
  });

export type EventPatch = z.output<typeof EventPatchSchema>;

export const VIEWS = ["day", "threeDays", "week", "month", "schedule", "year"] as const;
export type CalendarView = (typeof VIEWS)[number];

export const DENSITIES = ["compact", "normal", "comfortable"] as const;

/** a field left out takes its default (spec 3.5) */
export const CalendarSettingsSchema = z
  .object({
    defaultViewDesktop: z.enum(VIEWS).default("week"),
    defaultViewMobile: z.enum(VIEWS).default("threeDays"),
    /** 0 is Sunday */
    weekStart: z.union([z.literal(0), z.literal(1), z.literal(6)]).default(1),
    showWeekends: z.boolean().default(true),
    /** the hours the day grid shows, `dayEndHour` exclusive */
    dayStartHour: z.number().int().min(0).max(23).default(7),
    dayEndHour: z.number().int().min(1).max(24).default(23),
    density: z.enum(DENSITIES).default("normal"),
    weekNumbers: z.boolean().default(false),
    hour24: z.boolean().default(true),
    secondTimeZone: z.string().max(64).nullable().default(null),
    /** the step a drag or a stretch on the grid snaps to */
    snapMinutes: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(30)]).default(15),
    defaultDurationMinutes: z.number().int().min(5).max(1440).default(60),
    /** minutes before the start for a new event; null for none */
    defaultReminderMinutes: ReminderSchema.nullable().default(10),
    hiddenCalendars: z
      .array(z.uuid())
      .max(MAX_CALENDARS * 3)
      .default([]),
    hiddenLayers: z.array(z.string().max(120)).max(100).default([]),
  })
  .refine((value) => value.dayEndHour > value.dayStartHour, {
    message: "The day must end after it starts",
    path: ["dayEndHour"],
  })
  .refine((value) => value.secondTimeZone === null || isTimeZone(value.secondTimeZone), {
    message: "Unknown time zone",
    path: ["secondTimeZone"],
  });

export type CalendarSettings = z.output<typeof CalendarSettingsSchema>;
