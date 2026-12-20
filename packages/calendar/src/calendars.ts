import { AppError, type Database } from "@mosaic/core";
import type { Calendar } from "@mosaic/db";
import { toLocale } from "@mosaic/i18n";
import { CalendarErrors } from "./errors.ts";
import { notFound, type Owner } from "./owner.ts";
import { cancelRemindersOf } from "./reminders.ts";
import { endCalendarShares, isShared } from "./share-kind.ts";
import { type CalendarFields, type CalendarPatch, MAX_CALENDARS } from "./schemas.ts";

export type CalendarRow = Calendar;

const DEFAULT_NAMES = { ru: "Личное", en: "Personal" } as const;

/** the first call makes the default calendar, so there is always one */
export async function listCalendars(prisma: Database, owner: Owner): Promise<CalendarRow[]> {
  const rows = await prisma.calendar.findMany({ orderBy: { createdAt: "asc" } });
  if (rows.length > 0) return rows;
  const created = await prisma.calendar.create({
    data: {
      userId: owner.userId,
      name: DEFAULT_NAMES[toLocale(owner.language)],
      isDefault: true,
    },
  });
  return [created];
}

export async function createCalendar(
  prisma: Database,
  owner: Owner,
  fields: CalendarFields,
): Promise<CalendarRow> {
  const existing = await listCalendars(prisma, owner);
  if (existing.length >= MAX_CALENDARS)
    throw new AppError(CalendarErrors.CALENDAR_LIMIT_REACHED, { params: { limit: MAX_CALENDARS } });
  if (fields.isDefault) await prisma.calendar.updateMany({ data: { isDefault: false } });
  return prisma.calendar.create({
    data: {
      userId: owner.userId,
      name: fields.name,
      color: fields.color,
      isDefault: fields.isDefault,
    },
  });
}

export async function updateCalendar(
  prisma: Database,
  calendarId: string,
  patch: CalendarPatch,
): Promise<{ before: CalendarRow; after: CalendarRow }> {
  const before = await prisma.calendar.findUnique({ where: { id: calendarId } });
  if (!before) throw notFound();
  // the default flag only moves, new events always need a calendar to land in
  if (patch.isDefault === true) {
    // modules write into the default calendar unasked, so it cannot be one somebody else has
    if (await isShared(prisma, before.userId, calendarId))
      throw new AppError(CalendarErrors.CALENDAR_SHARED_NOT_DEFAULT);
    await prisma.calendar.updateMany({ data: { isDefault: false } });
  }
  const after = await prisma.calendar.update({
    where: { id: calendarId },
    data: {
      ...(patch.name !== undefined ? { name: patch.name } : {}),
      ...(patch.color !== undefined ? { color: patch.color } : {}),
      ...(patch.isDefault === true ? { isDefault: true } : {}),
    },
  });
  return { before, after };
}

export async function deleteCalendar(
  prisma: Database,
  owner: Owner,
  calendarId: string,
): Promise<CalendarRow> {
  const all = await listCalendars(prisma, owner);
  const target = all.find((calendar) => calendar.id === calendarId);
  if (!target) throw notFound();
  if (all.length === 1) throw new AppError(CalendarErrors.CALENDAR_LAST_ONE);
  const events = await prisma.calendarEvent.findMany({
    where: { calendarId },
    select: { id: true },
  });
  await cancelRemindersOf(
    prisma,
    owner.userId,
    events.map((event) => event.id),
  );
  await prisma.calendar.delete({ where: { id: calendarId } });
  await endCalendarShares(prisma, owner.userId, calendarId);
  if (target.isDefault) {
    // the new default must be one nobody else has: modules write into it unasked
    const rest = all.filter((calendar) => calendar.id !== calendarId);
    let next = rest[0];
    for (const calendar of rest) {
      if (!(await isShared(prisma, owner.userId, calendar.id))) {
        next = calendar;
        break;
      }
    }
    if (next) {
      await endCalendarShares(prisma, owner.userId, next.id);
      await prisma.calendar.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  }
  return target;
}
