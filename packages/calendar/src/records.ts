import { fieldError } from "@mosaic/core";
import type { CalendarEvent, CalendarEventException } from "@mosaic/db";
import {
  isLocalDateTime,
  isTimeZone,
  occurrences,
  occurrencesBetween,
  parseRule,
  zonedToUtc,
} from "@mosaic/scheduler";
import type { EntityRef, EventRecord, ExceptionRecord } from "./expand.ts";
import { addDays, addMinutes, dateOf, diffMinutes } from "./local.ts";
import { notFound } from "./owner.ts";
import { EntityRefSchema } from "./schemas.ts";

export type EventRow = CalendarEvent;
export type ExceptionRow = CalendarEventException;

const refOf = (value: unknown): EntityRef | null => {
  const parsed = EntityRefSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

export function toRecord(row: EventRow): EventRecord {
  return {
    id: row.id,
    calendarId: row.calendarId,
    title: row.title,
    notes: row.notes,
    location: row.location,
    allDay: row.allDay,
    startLocal: row.startLocal,
    endLocal: row.endLocal,
    timeZone: row.timeZone,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    rrule: row.rrule,
    busy: row.busy,
    reminders: row.reminders,
    ref: refOf(row.ref),
  };
}

export const toExceptionRecord = (row: ExceptionRow): ExceptionRecord => ({
  originalLocal: row.originalLocal,
  kind: row.kind,
  title: row.title,
  notes: row.notes,
  location: row.location,
  startLocal: row.startLocal,
  endLocal: row.endLocal,
  startsAt: row.startsAt,
  endsAt: row.endsAt,
});

/** How an event states its times to the outside: an all-day one by dates, the last day inclusive */
export function displayTimes(event: { allDay: boolean; startLocal: string; endLocal: string }): {
  start: string;
  end: string;
} {
  return event.allDay
    ? {
        start: dateOf(event.startLocal),
        end: dateOf(addDays(event.endLocal, -1)),
      }
    : { start: event.startLocal, end: event.endLocal };
}

export function localTimes(
  allDay: boolean,
  start: string,
  end: string,
): { startLocal: string; endLocal: string } {
  return allDay
    ? { startLocal: `${start}T00:00`, endLocal: addDays(`${end}T00:00`, 1) }
    : { startLocal: start, endLocal: end };
}

/** The last moment of the series for range queries, null while the repeat is endless */
export function seriesEnd(
  rrule: string | null,
  startLocal: string,
  endLocal: string,
  timeZone: string,
): Date | null {
  if (rrule === null) return null;
  const rule = parseRule(rrule);
  if (rule.count === null && rule.until === null) return null;
  const length = diffMinutes(startLocal, endLocal);
  let last: string | null = null;
  for (const occurrence of occurrences(rrule, startLocal, timeZone)) last = occurrence.local;
  return last === null ? null : zonedToUtc(addMinutes(last, length), timeZone);
}

export function checkRule(rrule: string | null, timeZone: string): void {
  if (!isTimeZone(timeZone)) throw fieldError("timeZone", `Unknown time zone ${timeZone}`);
  if (rrule === null) return;
  try {
    parseRule(rrule);
  } catch (error: unknown) {
    throw fieldError("rrule", error instanceof Error ? error.message : "Bad recurrence rule");
  }
}

export function assertLocals(startLocal: string, endLocal: string, allDay: boolean): void {
  if (!isLocalDateTime(startLocal) || !isLocalDateTime(endLocal))
    throw fieldError(
      "start",
      allDay ? "Expected dates like 2026-12-03" : "Expected 2026-12-03T10:00",
    );
  if (endLocal <= startLocal) throw fieldError("end", "The end is before the start");
}

/** Checks an occurrence name against the rule: a made-up one is a 404, not a silent new exception */
export function assertOccurrence(event: EventRecord, originalLocal: string): void {
  if (event.rrule === null) throw fieldError("occurrence", "The event does not repeat");
  const at = zonedToUtc(originalLocal, event.timeZone);
  const hit = occurrencesBetween(
    event.rrule,
    event.startLocal,
    event.timeZone,
    new Date(at.getTime() - 1),
    new Date(at.getTime() + 1),
  );
  if (!hit.some((occurrence) => occurrence.local === originalLocal)) throw notFound();
}
