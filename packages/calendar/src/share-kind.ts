import { AppError, CORE_SPACE, type Database, endShares, runAsSystem } from "@mosaic/core";
import { CalendarErrors } from "./errors.ts";

// the one thing of the core that can be shared (ADR-0079): a calendar, never the default one

export const SHARED_KIND = "calendar";

export const CALENDAR_SHARE_TITLE = { ru: "Календарь", en: "Calendar" } as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** what the owner calls their calendars among `ids`; the ones they do not have are left out */
export async function describeCalendars(
  prisma: Database,
  request: { userId: string; ids: readonly string[] },
): Promise<Array<{ id: string; title: string }>> {
  const wanted = request.ids.filter((id) => UUID.test(id));
  if (wanted.length === 0) return [];
  const rows = await runAsSystem(() =>
    prisma.calendar.findMany({
      where: { userId: request.userId, id: { in: wanted } },
      select: { id: true, name: true },
    }),
  );
  return rows.map((row) => ({ id: row.id, title: row.name }));
}

/** modules write into the default calendar unasked, so it stays its owner's alone */
export async function requireShareable(
  prisma: Database,
  userId: string,
  calendarId: string,
): Promise<void> {
  const row = await runAsSystem(() =>
    prisma.calendar.findFirst({ where: { userId, id: calendarId }, select: { isDefault: true } }),
  );
  if (row?.isDefault) throw new AppError(CalendarErrors.CALENDAR_DEFAULT_NOT_SHAREABLE);
}

/** whether somebody has been given the calendar, offers waiting included */
export async function isShared(
  prisma: Database,
  userId: string,
  calendarId: string,
): Promise<boolean> {
  const grants = await prisma.shareGrant.count({
    where: { ownerId: userId, space: CORE_SPACE, kind: SHARED_KIND, resourceId: calendarId },
  });
  return grants > 0;
}

/** a deleted calendar takes the grants on it along, and its recipients are told */
export async function endCalendarShares(
  prisma: Database,
  userId: string,
  calendarId: string,
): Promise<void> {
  await endShares(prisma, {
    accountId: userId,
    space: CORE_SPACE,
    kinds: [SHARED_KIND],
    resourceId: calendarId,
  });
}
