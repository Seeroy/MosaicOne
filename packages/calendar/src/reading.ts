import { AppError, type Database, fieldError } from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import { zonedToUtc } from "@mosaic/scheduler";
import { CalendarErrors } from "./errors.ts";
import { byStart, expandEvent, findFreeSlots, type FreeSlot, type Occurrence } from "./expand.ts";
import { addDays } from "./local.ts";
import type { Owner } from "./owner.ts";
import { toExceptionRecord, toRecord } from "./records.ts";
import { MAX_RANGE_DAYS } from "./schemas.ts";

/** both days inclusive */
export function dayBounds(timeZone: string, first: string, last: string): { from: Date; to: Date } {
  return {
    from: zonedToUtc(`${first}T00:00`, timeZone),
    to: zonedToUtc(addDays(`${last}T00:00`, 1), timeZone),
  };
}

/** events that have an occurrence in `[from, to)`, or a changed one; a repeat is matched by its series */
export const inWindow = (from: Date, to: Date): Prisma.CalendarEventWhereInput[] => [
  { rrule: null, startsAt: { lt: to }, endsAt: { gt: from } },
  {
    rrule: { not: null },
    startsAt: { lt: to },
    OR: [{ seriesEndsAt: null }, { seriesEndsAt: { gt: from } }],
  },
  {
    rrule: { not: null },
    exceptions: {
      some: { kind: "modified", startsAt: { lt: to }, endsAt: { gt: from } },
    },
  },
];

/** the same guard on the length of a period for every reader */
export function checkRange(from: Date, to: Date): void {
  if (to <= from) throw fieldError("to", "The end of the period is before its start");
  if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * 86_400_000)
    throw new AppError(CalendarErrors.CALENDAR_RANGE_TOO_WIDE, {
      params: { days: MAX_RANGE_DAYS },
    });
}

export interface RangeQuery {
  from: Date;
  to: Date;
  /** only these calendars; every calendar when left out */
  calendarIds?: readonly string[] | undefined;
}

/** What is on the calendar in `[from, to)`, repeats unrolled, in the order of the grid */
export async function listOccurrences(prisma: Database, query: RangeQuery): Promise<Occurrence[]> {
  checkRange(query.from, query.to);
  const rows = await prisma.calendarEvent.findMany({
    where: {
      ...(query.calendarIds ? { calendarId: { in: [...query.calendarIds] } } : {}),
      OR: inWindow(query.from, query.to),
    },
    include: { exceptions: true },
  });
  return rows
    .flatMap(({ exceptions, ...row }) =>
      expandEvent(toRecord(row), exceptions.map(toExceptionRecord), query.from, query.to),
    )
    .toSorted(byStart);
}

export async function findFree(
  prisma: Database,
  owner: Owner,
  query: {
    from: Date;
    to: Date;
    minutes: number;
    dayStart: string;
    dayEnd: string;
    limit: number;
    /** what others shared and the owner counts in their free time */
    also?: readonly Occurrence[];
  },
): Promise<FreeSlot[]> {
  const own = await listOccurrences(prisma, { from: query.from, to: query.to });
  return findFreeSlots([...own, ...(query.also ?? [])], { ...query, timeZone: owner.timeZone });
}
