import { occurrencesBetween, utcToLocal, zonedToUtc } from "@mosaic/scheduler";
import type { z } from "zod";
import { addDays, addMinutes, dateOf, diffMinutes } from "./local.ts";
import type { EntityRefSchema } from "./schemas.ts";

export type EntityRef = z.output<typeof EntityRefSchema>;

/** An event as stored: the wall clock the owner typed and the same moments as instants */
export interface EventRecord {
  id: string;
  calendarId: string;
  title: string;
  notes: string;
  location: string;
  allDay: boolean;
  startLocal: string;
  /** all-day events end at 00:00 after their last day (exclusive) */
  endLocal: string;
  timeZone: string;
  startsAt: Date;
  endsAt: Date;
  rrule: string | null;
  busy: boolean;
  reminders: readonly number[];
  ref: EntityRef | null;
}

export interface ExceptionRecord {
  originalLocal: string;
  kind: "cancelled" | "modified";
  title: string | null;
  notes: string | null;
  location: string | null;
  startLocal: string | null;
  endLocal: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
}

/** One thing on the grid: a single event, or one day of a repeating one */
export interface Occurrence {
  /** the event id, plus `@<recurrenceId>` for an occurrence of a repeating event */
  key: string;
  eventId: string;
  calendarId: string;
  title: string;
  notes: string;
  location: string;
  allDay: boolean;
  startLocal: string;
  endLocal: string;
  timeZone: string;
  startsAt: Date;
  endsAt: Date;
  recurring: boolean;
  /** where the rule put this occurrence: the name an exception and an edit of "this one" use */
  recurrenceId: string | null;
  /** this occurrence was moved or changed on its own */
  modified: boolean;
  busy: boolean;
  reminders: readonly number[];
  ref: EntityRef | null;
}

const DAY_MS = 86_400_000;
/** bounds the scan: longer repeating events are not looked for before the window */
const MAX_SPAN_DAYS = 60;

const single = (event: EventRecord): Occurrence => ({
  key: event.id,
  eventId: event.id,
  calendarId: event.calendarId,
  title: event.title,
  notes: event.notes,
  location: event.location,
  allDay: event.allDay,
  startLocal: event.startLocal,
  endLocal: event.endLocal,
  timeZone: event.timeZone,
  startsAt: event.startsAt,
  endsAt: event.endsAt,
  recurring: false,
  recurrenceId: null,
  modified: false,
  busy: event.busy,
  reminders: event.reminders,
  ref: event.ref,
});

export const overlaps = (
  a: { startsAt: Date; endsAt: Date },
  b: { startsAt: Date; endsAt: Date },
): boolean => a.startsAt < b.endsAt && b.startsAt < a.endsAt;

const intersects = (item: { startsAt: Date; endsAt: Date }, from: Date, to: Date): boolean =>
  item.startsAt < to && item.endsAt > from;

/** repeats count on the wall clock, so 10:00 stays 10:00 across a clock change */
export function expandEvent(
  event: EventRecord,
  exceptions: readonly ExceptionRecord[],
  from: Date,
  to: Date,
): Occurrence[] {
  if (event.rrule === null) return intersects(event, from, to) ? [single(event)] : [];

  const rrule = event.rrule;
  const length = diffMinutes(event.startLocal, event.endLocal);
  const lookBack = Math.min(length / 1440 + 1, MAX_SPAN_DAYS) * DAY_MS;
  const found: Occurrence[] = [];

  const starts = occurrencesBetween(
    rrule,
    event.startLocal,
    event.timeZone,
    new Date(from.getTime() - lookBack),
    to,
    exceptions.map((exception) => exception.originalLocal),
  );
  for (const start of starts) {
    const endLocal = addMinutes(start.local, length);
    const item: Occurrence = {
      ...single(event),
      key: `${event.id}@${start.local}`,
      startLocal: start.local,
      endLocal,
      startsAt: start.instant,
      endsAt: zonedToUtc(endLocal, event.timeZone),
      recurring: true,
      recurrenceId: start.local,
    };
    if (intersects(item, from, to)) found.push(item);
  }

  for (const exception of exceptions) {
    if (
      exception.kind !== "modified" ||
      !exception.startLocal ||
      !exception.endLocal ||
      !exception.startsAt ||
      !exception.endsAt
    )
      continue;
    const item: Occurrence = {
      ...single(event),
      key: `${event.id}@${exception.originalLocal}`,
      title: exception.title ?? event.title,
      notes: exception.notes ?? event.notes,
      location: exception.location ?? event.location,
      startLocal: exception.startLocal,
      endLocal: exception.endLocal,
      startsAt: exception.startsAt,
      endsAt: exception.endsAt,
      recurring: true,
      recurrenceId: exception.originalLocal,
      modified: true,
    };
    if (intersects(item, from, to)) found.push(item);
  }
  return found.toSorted(byStart);
}

export const byStart = (a: Occurrence, b: Occurrence): number =>
  a.startsAt.getTime() - b.startsAt.getTime() ||
  b.endsAt.getTime() - a.endsAt.getTime() ||
  a.key.localeCompare(b.key);

/** Busy occurrences that overlap the span: what a new event would collide with */
export function findConflicts(
  occurrences: readonly Occurrence[],
  span: { startsAt: Date; endsAt: Date },
  ignoreEventId?: string,
): Occurrence[] {
  return occurrences.filter(
    (item) => item.busy && item.eventId !== ignoreEventId && overlaps(item, span),
  );
}

export interface FreeSlot {
  startsAt: Date;
  endsAt: Date;
}

export interface FreeSearch {
  /** only moments after this count; usually "now" */
  from: Date;
  to: Date;
  minutes: number;
  timeZone: string;
  /** the working window of every day, `HH:mm` on the wall clock of `timeZone` */
  dayStart: string;
  dayEnd: string;
  limit: number;
}

/** Gaps of at least `minutes` inside the working hours of each day, between the busy occurrences */
export function findFreeSlots(busy: readonly Occurrence[], search: FreeSearch): FreeSlot[] {
  const blocks = busy
    .filter((item) => item.busy)
    .map((item) => ({ startsAt: item.startsAt, endsAt: item.endsAt }))
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const need = search.minutes * 60_000;
  const slots: FreeSlot[] = [];

  let day = dateOf(utcToLocal(search.from, search.timeZone));
  const lastDay = dateOf(utcToLocal(search.to, search.timeZone));
  for (let guard = 0; day <= lastDay && guard < MAX_SPAN_DAYS * 8; guard += 1) {
    const open = zonedToUtc(`${day}T${search.dayStart}`, search.timeZone);
    const close = zonedToUtc(`${day}T${search.dayEnd}`, search.timeZone);
    let cursor = new Date(Math.max(open.getTime(), search.from.getTime()));
    const end = new Date(Math.min(close.getTime(), search.to.getTime()));
    for (const block of blocks) {
      if (block.endsAt <= cursor) continue;
      if (block.startsAt >= end) break;
      if (block.startsAt.getTime() - cursor.getTime() >= need) {
        slots.push({ startsAt: cursor, endsAt: block.startsAt });
        if (slots.length >= search.limit) return slots;
      }
      if (block.endsAt > cursor) cursor = block.endsAt;
    }
    if (end.getTime() - cursor.getTime() >= need) {
      slots.push({ startsAt: cursor, endsAt: end });
      if (slots.length >= search.limit) return slots;
    }
    day = addDays(`${day}T00:00`, 1).slice(0, 10);
  }
  return slots;
}
