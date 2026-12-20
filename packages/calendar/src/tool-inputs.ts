import { isLocalDateTime, utcToLocal } from "@mosaic/scheduler";
import { z } from "zod";
import { addMinutes } from "./local.ts";
import {
  EventFieldsSchema,
  EventPatchSchema,
  EventScopeSchema,
  LocalDateSchema,
  LocalDateTimeSchema,
  type EventFields,
  type EventPatch,
} from "./schemas.ts";

const SAME_DAY_HINT =
  "on the owner's wall clock, `YYYY-MM-DDTHH:mm` with no seconds or offset, or `YYYY-MM-DD` for an all-day event";

export const CreateInput = z.object({
  title: z.string().trim().min(1).max(200),
  start: z.string().describe(`When it starts, ${SAME_DAY_HINT}`),
  end: z.string().optional().describe("When it ends; leave out and give `durationMinutes` instead"),
  durationMinutes: z.number().int().min(5).max(10_080).optional(),
  allDay: z.boolean().default(false),
  calendarId: z
    .uuid()
    .optional()
    .describe("from calendar_list; the default calendar when left out"),
  location: z.string().max(300).default(""),
  notes: z.string().max(4000).default(""),
  rrule: z
    .string()
    .max(300)
    .nullable()
    .default(null)
    .describe(
      "FREQ=DAILY|WEEKLY|MONTHLY|YEARLY, INTERVAL, BYDAY (weekly), COUNT or UNTIL; null for a single event",
    ),
  reminders: z
    .array(z.number().int().min(-1439).max(40_320))
    .max(5)
    // a default here would make the field required in the schema the model gets
    .optional()
    .describe(
      "minutes before the start; leave out for the owner's usual reminder, [] only when they want none",
    ),
  busy: z.boolean().default(true),
});

const WRITTEN = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::[0-5]\d(?:\.\d+)?)?([+-]\d{2}:\d{2})?$/;

/** a "Z" is left for the schema to refuse: models put it after a wall clock as often as after UTC */
export function toWallClock(value: string, timeZone: string): string {
  const [, local, offset] = WRITTEN.exec(value) ?? [];
  if (local === undefined || !isLocalDateTime(local)) return value;
  if (offset === undefined) return local;
  const instant = new Date(`${local}${offset}`);
  return Number.isNaN(instant.getTime()) ? value : utcToLocal(instant, timeZone);
}

function eventTime(value: string, allDay: boolean, timeZone: string): string {
  return allDay
    ? LocalDateSchema.parse(value)
    : LocalDateTimeSchema.parse(toWallClock(value, timeZone));
}

/** what an event takes when the call does not say */
export interface EventDefaults {
  timeZone: string;
  minutes: number;
  reminders: readonly number[];
}

export function toFields(
  input: z.output<typeof CreateInput>,
  defaults: EventDefaults,
): EventFields {
  const allDay = input.allDay;
  const start = eventTime(input.start, allDay, defaults.timeZone);
  const end =
    input.end === undefined
      ? allDay
        ? start
        : addMinutes(start, input.durationMinutes ?? defaults.minutes)
      : eventTime(input.end, allDay, defaults.timeZone);
  return EventFieldsSchema.parse({
    title: input.title,
    notes: input.notes,
    location: input.location,
    allDay,
    start,
    end,
    rrule: input.rrule,
    busy: input.busy,
    reminders: input.reminders ?? [...defaults.reminders],
    ...(input.calendarId ? { calendarId: input.calendarId } : {}),
  });
}

export const UpdateInput = z.object({
  eventId: z.uuid().describe("from calendar_list"),
  scope: EventScopeSchema.default("all").describe(
    "`this` changes one occurrence of a repeating event (name it in `occurrence`), `all` the whole series",
  ),
  occurrence: LocalDateTimeSchema.optional().describe(
    "the `occurrence` of calendar_list when scope is `this`",
  ),
  title: z.string().trim().min(1).max(200).optional(),
  start: z.string().optional().describe(`New start, ${SAME_DAY_HINT}; give the end with it`),
  end: z.string().optional(),
  location: z.string().max(300).optional(),
  notes: z.string().max(4000).optional(),
  calendarId: z.uuid().optional(),
  rrule: z.string().max(300).nullable().optional(),
  reminders: z.array(z.number().int().min(-1439).max(40_320)).max(5).optional(),
  busy: z.boolean().optional(),
});

// the schema drops `eventId`, which is not a field of the event
export const toPatch = (
  input: z.output<typeof UpdateInput>,
  { allDay, timeZone }: { allDay: boolean; timeZone: string },
): EventPatch =>
  EventPatchSchema.parse({
    ...input,
    ...(input.start !== undefined && { start: eventTime(input.start, allDay, timeZone) }),
    ...(input.end !== undefined && { end: eventTime(input.end, allDay, timeZone) }),
  });

export const DeleteInput = z.object({
  eventId: z.uuid().describe("from calendar_list"),
  scope: EventScopeSchema.default("all"),
  occurrence: LocalDateTimeSchema.optional(),
});

export const RangeInput = z.object({
  from: LocalDateSchema.describe("first day, `YYYY-MM-DD` on the owner's wall clock"),
  to: LocalDateSchema.describe("last day, inclusive"),
  calendarId: z.uuid().optional(),
});

export const FreeInput = z.object({
  from: LocalDateSchema.describe("first day to look at"),
  to: LocalDateSchema.describe("last day to look at, inclusive"),
  minutes: z.number().int().min(5).max(720).describe("how long the free window must be"),
  dayStart: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .default("09:00"),
  dayEnd: z
    .string()
    .regex(/^([01]\d|2[0-4]):[0-5]\d$/)
    .default("18:00"),
  limit: z.number().int().min(1).max(20).default(8),
});
