import {
  CalendarFieldsSchema,
  CalendarPatchSchema,
  CalendarSettingsSchema,
  EntityRefSchema,
  EventFieldsSchema,
  EventPatchSchema,
  EventScopeSchema,
  LocalDateSchema,
  LocalDateTimeSchema,
} from "@mosaic/calendar";
import { z } from "zod";
import { idParam } from "../http/params.ts";

export const CalendarViewSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    /** a colour token of the theme */
    color: z.string(),
    isDefault: z.boolean(),
  })
  .meta({ id: "Calendar" });

export const CalendarListSchema = z
  .object({ calendars: z.array(CalendarViewSchema) })
  .meta({ id: "CalendarList" });

const OccurrenceSchema = z
  .object({
    /** the event id, plus `@<recurrenceId>` for one occurrence of a repeating event */
    key: z.string(),
    eventId: z.uuid(),
    calendarId: z.uuid(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    /** `YYYY-MM-DDTHH:mm` on the wall clock of `timeZone`, or `YYYY-MM-DD` for an all-day event */
    start: z.string(),
    /** the same; for an all-day event the last day, inclusive */
    end: z.string(),
    timeZone: z.string(),
    startsAt: z.date(),
    endsAt: z.date(),
    recurring: z.boolean(),
    /** where the rule put it, send as `occurrence` to change or delete only this one */
    recurrenceId: z.string().nullable(),
    /** this occurrence was moved or changed on its own */
    modified: z.boolean(),
    busy: z.boolean(),
    reminders: z.array(z.number().int()),
    ref: EntityRefSchema.nullable(),
  })
  .meta({ id: "CalendarOccurrence" });

export const OccurrenceListSchema = z
  .object({
    /** the zone of the owner: the wall clock the grid is drawn on */
    timeZone: z.string(),
    events: z.array(OccurrenceSchema),
  })
  .meta({ id: "CalendarOccurrenceList" });

export const EventViewSchema = z
  .object({
    id: z.uuid(),
    calendarId: z.uuid(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    /** the repeat rule, null for a single event */
    rrule: z.string().nullable(),
    busy: z.boolean(),
    reminders: z.array(z.number().int()),
    ref: EntityRefSchema.nullable(),
    /** occurrences of the series that were cancelled or changed on their own */
    exceptions: z.array(
      z.object({ originalLocal: z.string(), kind: z.enum(["cancelled", "modified"]) }),
    ),
    createdAt: z.date(),
  })
  .meta({ id: "CalendarEvent" });

export const CreateCalendarSchema = CalendarFieldsSchema.meta({ id: "CreateCalendar" });

export const UpdateCalendarSchema = CalendarPatchSchema.meta({ id: "UpdateCalendar" });

export const CreateEventSchema = EventFieldsSchema.meta({ id: "CreateCalendarEvent" });

export const UpdateEventSchema = EventPatchSchema.meta({ id: "UpdateCalendarEvent" });

export const SettingsSchema = CalendarSettingsSchema.meta({ id: "CalendarSettings" });

export const SettingsViewSchema = z
  .object({
    /** the zone of the owner, which "today" and the grid are counted in */
    timeZone: z.string(),
    settings: CalendarSettingsSchema,
  })
  .meta({ id: "CalendarSettingsView" });

export const RangeQuery = z.object({
  /** the first day, `YYYY-MM-DD` on the owner's wall clock */
  from: LocalDateSchema,
  /** the last day, inclusive */
  to: LocalDateSchema,
  /** comma separated ids; every calendar when left out */
  calendarIds: z.string().max(1000).optional(),
});

/** the ids of `calendarIds`; a malformed one is dropped rather than refused */
export const calendarIdsOf = (raw: string | undefined): string[] | undefined =>
  raw
    ?.split(",")
    .map((item) => item.trim())
    .filter((item) => idParam.safeParse(item).success);

export const DeleteQuery = z.object({
  scope: EventScopeSchema.default("all"),
  occurrence: LocalDateTimeSchema.optional(),
});

const SharedCalendarSchema = z
  .object({
    /** the grant that gives it, for the switches of the recipient */
    grantId: z.uuid(),
    id: z.uuid(),
    name: z.string(),
    color: z.string(),
    level: z.enum(["read", "write"]),
    owner: z.object({ id: z.uuid(), name: z.string() }),
    /** counted in the free time of the recipient */
    inBrief: z.boolean(),
  })
  .meta({ id: "SharedCalendar" });

export const SharedCalendarListSchema = z
  .object({ calendars: z.array(SharedCalendarSchema) })
  .meta({ id: "SharedCalendarList" });

const SharedOccurrenceSchema = OccurrenceSchema.omit({ reminders: true, ref: true })
  .extend({
    ownerName: z.string(),
    level: z.enum(["read", "write"]),
    /** the grant gives no write, or a module put the event there */
    readOnly: z.boolean(),
  })
  .meta({ id: "SharedCalendarOccurrence" });

export const SharedOccurrenceListSchema = z
  .object({
    timeZone: z.string(),
    events: z.array(SharedOccurrenceSchema),
  })
  .meta({ id: "SharedCalendarOccurrenceList" });

export const SharedEventViewSchema = z
  .object({
    id: z.uuid(),
    calendarId: z.uuid(),
    ownerName: z.string(),
    level: z.enum(["read", "write"]),
    readOnly: z.boolean(),
    title: z.string(),
    notes: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    rrule: z.string().nullable(),
    busy: z.boolean(),
    exceptions: z.array(
      z.object({ originalLocal: z.string(), kind: z.enum(["cancelled", "modified"]) }),
    ),
  })
  .meta({ id: "SharedCalendarEvent" });

/** the reminders and the link of an event are the owner's, so what the body names of them is ignored */
export const CreateSharedEventSchema = EventFieldsSchema.meta({ id: "CreateSharedCalendarEvent" });

export const UpdateSharedEventSchema = EventPatchSchema.meta({ id: "UpdateSharedCalendarEvent" });
