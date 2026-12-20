import { AppError, type Database, fieldError } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { zonedToUtc } from "@mosaic/scheduler";
import { listCalendars } from "./calendars.ts";
import { CalendarErrors } from "./errors.ts";
import type { EventRecord } from "./expand.ts";
import { addMinutes, diffMinutes } from "./local.ts";
import { notFound, type Owner } from "./owner.ts";
import {
  assertLocals,
  assertOccurrence,
  checkRule,
  displayTimes,
  type EventRow,
  type ExceptionRow,
  localTimes,
  seriesEnd,
  toExceptionRecord,
  toRecord,
} from "./records.ts";
import { cancelReminders, syncReminders } from "./reminders.ts";
import { type EventFields, type EventPatch, MAX_EVENTS } from "./schemas.ts";

export interface EventWithExceptions {
  row: EventRow;
  exceptions: ExceptionRow[];
}

export async function createEvent(
  prisma: Database,
  owner: Owner,
  fields: EventFields,
  now: Date = new Date(),
  /** `mod:<slug>` for an event a module created; only such an event may be changed by that module */
  source?: string,
): Promise<EventRow> {
  const timeZone = fields.timeZone ?? owner.timeZone;
  checkRule(fields.rrule, timeZone);
  if ((await prisma.calendarEvent.count()) >= MAX_EVENTS)
    throw new AppError(CalendarErrors.CALENDAR_EVENT_LIMIT_REACHED, {
      params: { limit: MAX_EVENTS },
    });
  const calendars = await listCalendars(prisma, owner);
  const calendar =
    fields.calendarId === undefined
      ? (calendars.find((item) => item.isDefault) ?? calendars[0])
      : calendars.find((item) => item.id === fields.calendarId);
  if (!calendar) throw fieldError("calendarId", "No such calendar");

  const { startLocal, endLocal } = localTimes(fields.allDay, fields.start, fields.end);
  const row = await prisma.calendarEvent.create({
    data: {
      userId: owner.userId,
      calendarId: calendar.id,
      title: fields.title,
      notes: fields.notes,
      location: fields.location,
      allDay: fields.allDay,
      startLocal,
      endLocal,
      timeZone,
      startsAt: zonedToUtc(startLocal, timeZone),
      endsAt: zonedToUtc(endLocal, timeZone),
      rrule: fields.rrule,
      seriesEndsAt: seriesEnd(fields.rrule, startLocal, endLocal, timeZone),
      busy: fields.busy,
      reminders: [...fields.reminders],
      ...(fields.ref ? { ref: fields.ref } : {}),
      ...(source ? { source } : {}),
    },
  });
  await syncReminders(prisma, owner.userId, toRecord(row), [], owner.language, now);
  return row;
}

export async function getEvent(prisma: Database, eventId: string): Promise<EventWithExceptions> {
  const row = await prisma.calendarEvent.findUnique({
    where: { id: eventId },
    include: { exceptions: true },
  });
  if (!row) throw notFound();
  const { exceptions, ...event } = row;
  return { row: event, exceptions };
}

export async function updateEvent(
  prisma: Database,
  owner: Owner,
  eventId: string,
  patch: EventPatch,
  now: Date = new Date(),
): Promise<{ before: EventRow; after: EventRow }> {
  const current = await getEvent(prisma, eventId);
  if (patch.scope === "all") return updateSeries(prisma, owner, current, patch, now);
  await updateOccurrence(prisma, owner, current, patch, now);
  return { before: current.row, after: current.row };
}

async function updateOccurrence(
  prisma: Database,
  owner: Owner,
  current: EventWithExceptions,
  patch: EventPatch,
  now: Date,
): Promise<void> {
  const record = toRecord(current.row);
  const eventId = record.id;
  const originalLocal = patch.occurrence ?? "";
  assertOccurrence(record, originalLocal);
  const existing = current.exceptions.find((item) => item.originalLocal === originalLocal);
  const baseStart = existing?.startLocal ?? originalLocal;
  const baseEnd =
    existing?.endLocal ??
    addMinutes(originalLocal, diffMinutes(record.startLocal, record.endLocal));
  const times =
    patch.start !== undefined && patch.end !== undefined
      ? localTimes(record.allDay, patch.start, patch.end)
      : { startLocal: baseStart, endLocal: baseEnd };
  assertLocals(times.startLocal, times.endLocal, record.allDay);
  const data = {
    kind: "modified" as const,
    title: patch.title ?? existing?.title ?? null,
    notes: patch.notes ?? existing?.notes ?? null,
    location: patch.location ?? existing?.location ?? null,
    startLocal: times.startLocal,
    endLocal: times.endLocal,
    startsAt: zonedToUtc(times.startLocal, record.timeZone),
    endsAt: zonedToUtc(times.endLocal, record.timeZone),
  };
  await prisma.calendarEventException.upsert({
    where: { eventId_originalLocal: { eventId, originalLocal } },
    create: { userId: owner.userId, eventId, originalLocal, ...data },
    update: data,
  });
  await resyncReminders(prisma, owner, record, now);
}

// the reminders follow the exceptions as they are stored now
async function resyncReminders(
  prisma: Database,
  owner: Owner,
  record: EventRecord,
  now: Date = new Date(),
): Promise<void> {
  const exceptions = await prisma.calendarEventException.findMany({
    where: { eventId: record.id },
  });
  await syncReminders(
    prisma,
    owner.userId,
    record,
    exceptions.map(toExceptionRecord),
    owner.language,
    now,
  );
}

async function updateSeries(
  prisma: Database,
  owner: Owner,
  current: EventWithExceptions,
  patch: EventPatch,
  now: Date,
): Promise<{ before: EventRow; after: EventRow }> {
  const before = current.row;
  const eventId = before.id;
  const allDay = patch.allDay ?? before.allDay;
  const timeZone = patch.timeZone ?? before.timeZone;
  const rrule = patch.rrule === undefined ? before.rrule : patch.rrule;
  checkRule(rrule, timeZone);
  const shown = displayTimes(before);
  const start = patch.start ?? (patch.allDay === undefined ? shown.start : undefined);
  const end = patch.end ?? (patch.allDay === undefined ? shown.end : undefined);
  if (start === undefined || end === undefined)
    throw fieldError("start", "Give the start and the end when changing between all-day and timed");
  const { startLocal, endLocal } = localTimes(allDay, start, end);
  assertLocals(startLocal, endLocal, allDay);

  if (patch.calendarId !== undefined) {
    const owns = await prisma.calendar.findUnique({ where: { id: patch.calendarId } });
    if (!owns) throw fieldError("calendarId", "No such calendar");
  }
  // a moved or changed series puts its occurrences elsewhere, so the single changes to them no longer apply
  const reshaped =
    startLocal !== before.startLocal ||
    endLocal !== before.endLocal ||
    timeZone !== before.timeZone ||
    rrule !== before.rrule;
  if (reshaped) await prisma.calendarEventException.deleteMany({ where: { eventId } });

  const after = await prisma.calendarEvent.update({
    where: { id: eventId },
    data: {
      ...(patch.calendarId !== undefined
        ? { calendar: { connect: { id: patch.calendarId } } }
        : {}),
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      ...(patch.location !== undefined ? { location: patch.location } : {}),
      ...(patch.busy !== undefined ? { busy: patch.busy } : {}),
      ...(patch.reminders !== undefined ? { reminders: [...patch.reminders] } : {}),
      ...(patch.ref !== undefined ? { ref: patch.ref ?? Prisma.DbNull } : {}),
      allDay,
      timeZone,
      startLocal,
      endLocal,
      startsAt: zonedToUtc(startLocal, timeZone),
      endsAt: zonedToUtc(endLocal, timeZone),
      rrule,
      seriesEndsAt: seriesEnd(rrule, startLocal, endLocal, timeZone),
    },
  });
  const exceptions = reshaped ? [] : current.exceptions.map(toExceptionRecord);
  await syncReminders(prisma, owner.userId, toRecord(after), exceptions, owner.language, now);
  return { before, after };
}

export async function deleteEvent(
  prisma: Database,
  owner: Owner,
  eventId: string,
  target: { scope: "all" | "this"; occurrence?: string | undefined },
): Promise<EventRow> {
  const current = await getEvent(prisma, eventId);
  if (target.scope === "all") {
    await cancelReminders(prisma, owner.userId, eventId);
    await prisma.calendarEvent.delete({ where: { id: eventId } });
    return current.row;
  }
  const originalLocal = target.occurrence ?? "";
  assertOccurrence(toRecord(current.row), originalLocal);
  const data = {
    kind: "cancelled" as const,
    title: null,
    notes: null,
    location: null,
    startLocal: null,
    endLocal: null,
    startsAt: null,
    endsAt: null,
  };
  await prisma.calendarEventException.upsert({
    where: { eventId_originalLocal: { eventId, originalLocal } },
    create: { userId: owner.userId, eventId, originalLocal, ...data },
    update: data,
  });
  await resyncReminders(prisma, owner, toRecord(current.row));
  return current.row;
}
