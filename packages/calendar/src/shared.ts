import {
  ACCOUNT_NAME_FIELDS,
  accessOfShare,
  accountName,
  AppError,
  CORE_SPACE,
  CommonErrors,
  type Database,
  noteSharedWriters,
  openOfCore,
  receivedOfCore,
  recordSharedWrite,
  runAsSystem,
  ShareErrors,
  type ShareLevel,
  type SharedAccess,
} from "@mosaic/core";
import { withShare } from "@mosaic/core/shared-scope";
import type { Prisma } from "@mosaic/db";
import { CalendarErrors } from "./errors.ts";
import {
  byStart,
  type EventRecord,
  type ExceptionRecord,
  expandEvent,
  type Occurrence,
} from "./expand.ts";
import { createEvent, deleteEvent, updateEvent } from "./events.ts";
import type { Owner } from "./owner.ts";
import { SHARED_KIND } from "./share-kind.ts";
import { checkRange, inWindow } from "./reading.ts";
import { displayTimes, type EventRow } from "./records.ts";
import { type EventFields, type EventPatch, MAX_EVENTS } from "./schemas.ts";

// every query here runs inside one opened grant, so it reads and writes only what that grant allows

export interface SharedCalendar {
  grantId: string;
  calendarId: string;
  name: string;
  color: string;
  level: ShareLevel;
  ownerId: string;
  ownerName: string;
  /** counted in the free time of the recipient */
  inBrief: boolean;
}

/** an occurrence of somebody else's calendar: whole, but without their reminders and what the event points at */
export interface SharedOccurrence extends Occurrence {
  ownerId: string;
  ownerName: string;
  level: ShareLevel;
  /** the grant gives no write, or a module put the event there */
  readOnly: boolean;
}

const CALENDAR = { id: true, name: true, color: true } as const satisfies Prisma.CalendarSelect;

const EVENT = {
  id: true,
  calendarId: true,
  title: true,
  notes: true,
  location: true,
  allDay: true,
  startLocal: true,
  endLocal: true,
  timeZone: true,
  startsAt: true,
  endsAt: true,
  rrule: true,
  busy: true,
  source: true,
} as const satisfies Prisma.CalendarEventSelect;

const EXCEPTION = {
  originalLocal: true,
  kind: true,
  title: true,
  notes: true,
  location: true,
  startLocal: true,
  endLocal: true,
  startsAt: true,
  endsAt: true,
} as const satisfies Prisma.CalendarEventExceptionSelect;

type SharedRow = Prisma.CalendarEventGetPayload<{ select: typeof EVENT }>;

const notFound = (): AppError => new AppError(CommonErrors.NOT_FOUND);

const accessOfCalendar = (userId: string, share: SharedCalendar): SharedAccess => ({
  grantId: share.grantId,
  recipientId: userId,
  ownerId: share.ownerId,
  ownerName: share.ownerName,
  resourceId: share.calendarId,
  level: share.level,
});

/** the calendars received now, for the person, the assistant or only what is counted in free time */
export async function sharedCalendars(
  prisma: Database,
  userId: string,
  options: { inBrief?: boolean; calendarIds?: readonly string[] | undefined } = {},
): Promise<SharedCalendar[]> {
  const shares = (
    await receivedOfCore(prisma, userId, SHARED_KIND, {
      ...(options.inBrief && { inBrief: true }),
    })
  ).filter(
    (share) => options.calendarIds === undefined || options.calendarIds.includes(share.resourceId),
  );
  const found: SharedCalendar[] = [];
  for (const share of shares) {
    const calendar = await withShare(accessOfShare(userId, share), () =>
      prisma.calendar.findFirst({ select: CALENDAR }),
    );
    if (!calendar) continue;
    found.push({
      grantId: share.grantId,
      calendarId: calendar.id,
      name: calendar.name,
      color: calendar.color,
      level: share.level,
      ownerId: share.ownerId,
      ownerName: share.ownerName,
      inBrief: share.inBrief,
    });
  }
  return found.toSorted((a, b) => a.name.localeCompare(b.name));
}

const recordOf = ({ source: _source, ...row }: SharedRow): EventRecord => ({
  ...row,
  // the reminders and the link are the owner's own
  reminders: [],
  ref: null,
});

/** What is on the shared calendars in `[from, to)`, repeats unrolled; an empty list for whoever may open nothing */
export async function sharedOccurrences(
  prisma: Database,
  userId: string,
  query: {
    from: Date;
    to: Date;
    calendarIds?: readonly string[] | undefined;
    inBrief?: boolean;
  },
): Promise<SharedOccurrence[]> {
  checkRange(query.from, query.to);
  const found: SharedOccurrence[] = [];
  const calendars = await sharedCalendars(prisma, userId, {
    ...(query.inBrief && { inBrief: true }),
    calendarIds: query.calendarIds,
  });
  for (const share of calendars) {
    const rows = await withShare(accessOfCalendar(userId, share), () =>
      prisma.calendarEvent.findMany({
        where: { OR: inWindow(query.from, query.to) },
        select: { ...EVENT, exceptions: { select: EXCEPTION } },
      }),
    );
    for (const { exceptions, ...row } of rows) {
      const records: ExceptionRecord[] = exceptions;
      for (const item of expandEvent(recordOf(row), records, query.from, query.to)) {
        found.push({
          ...item,
          ownerId: share.ownerId,
          ownerName: share.ownerName,
          level: share.level,
          readOnly: share.level !== "write" || row.source !== null,
        });
      }
    }
  }
  return found.toSorted(byStart);
}

export interface SharedMatch {
  event: EventRecord;
  exceptions: ExceptionRecord[];
  calendar: SharedCalendar;
}

/** the events of the shared calendars whose words hold the text, most recent first, for the search of the hub */
export async function sharedMatches(
  prisma: Database,
  userId: string,
  query: string,
  take: number,
): Promise<SharedMatch[]> {
  const contains = { contains: query, mode: "insensitive" } as const;
  const words = [{ title: contains }, { location: contains }, { notes: contains }];
  const found: SharedMatch[] = [];
  for (const calendar of await sharedCalendars(prisma, userId)) {
    const rows = await withShare(accessOfCalendar(userId, calendar), () =>
      prisma.calendarEvent.findMany({
        where: { OR: [...words, { exceptions: { some: { kind: "modified", OR: words } } }] },
        select: { ...EVENT, exceptions: { select: EXCEPTION } },
        orderBy: { startsAt: "desc" },
        take,
      }),
    );
    for (const { exceptions, ...row } of rows) {
      found.push({ event: recordOf(row), exceptions, calendar });
    }
  }
  return found;
}

export interface SharedEventView {
  id: string;
  calendarId: string;
  ownerName: string;
  level: ShareLevel;
  readOnly: boolean;
  title: string;
  notes: string;
  location: string;
  allDay: boolean;
  start: string;
  end: string;
  timeZone: string;
  rrule: string | null;
  busy: boolean;
  exceptions: Array<{ originalLocal: string; kind: "cancelled" | "modified" }>;
}

/** one event of a shared calendar, null when there is no such grant or no such event in it */
export async function sharedEvent(
  prisma: Database,
  userId: string,
  calendarId: string,
  eventId: string,
): Promise<SharedEventView | null> {
  const access = await openOfCore(prisma, userId, {
    kind: SHARED_KIND,
    resourceId: calendarId,
    write: false,
  });
  if (!access) return null;
  const row = await withShare(access, () =>
    prisma.calendarEvent.findFirst({
      where: { id: eventId },
      select: { ...EVENT, exceptions: { select: EXCEPTION } },
    }),
  );
  if (!row) return null;
  const shown = displayTimes(row);
  return {
    id: row.id,
    calendarId: row.calendarId,
    ownerName: access.ownerName,
    level: access.level,
    readOnly: access.level !== "write" || row.source !== null,
    title: row.title,
    notes: row.notes,
    location: row.location,
    allDay: row.allDay,
    start: shown.start,
    end: shown.end,
    timeZone: row.timeZone,
    rrule: row.rrule,
    busy: row.busy,
    exceptions: row.exceptions.map((item) => ({
      originalLocal: item.originalLocal,
      kind: item.kind,
    })),
  };
}

export interface SharedWriter {
  access: SharedAccess;
  create(fields: EventFields): Promise<EventRow>;
  update(eventId: string, patch: EventPatch): Promise<{ before: EventRow; after: EventRow }>;
  remove(
    eventId: string,
    target: { scope: "all" | "this"; occurrence?: string | undefined },
  ): Promise<EventRow>;
}

/** Only a person at a screen or a confirmed card may write; reminders and the link of an event stay the owner's */
export async function openSharedWriter(
  prisma: Database,
  actor: Owner,
  calendarId: string,
  beforeWrite: (access: SharedAccess) => Promise<void> = () => Promise.resolve(),
): Promise<SharedWriter> {
  const access = await openOfCore(prisma, actor.userId, {
    kind: SHARED_KIND,
    resourceId: calendarId,
    write: true,
  });
  if (!access) throw notFound();
  const people = await runAsSystem(async () => ({
    owner: await prisma.user.findUnique({
      where: { id: access.ownerId },
      select: { language: true },
    }),
    writer: await prisma.user.findUnique({
      where: { id: actor.userId },
      select: ACCOUNT_NAME_FIELDS,
    }),
  }));
  const language = people.owner?.language ?? actor.language;
  const recipientName = people.writer ? accountName(people.writer) : "";
  // the zone an event is typed in is the writer's, the language of its reminders the owner's
  const owner: Owner = { userId: access.ownerId, timeZone: actor.timeZone, language };

  /** an event a module put there may be seen but never changed by a recipient */
  const ownEvent = async (eventId: string): Promise<void> => {
    const current = await prisma.calendarEvent.findFirst({
      where: { id: eventId },
      select: { source: true },
    });
    if (!current) throw notFound();
    if (current.source !== null) throw new AppError(ShareErrors.SHARE_READ_ONLY);
  };

  /** the owner's log names who wrote; the writer's own line is made by whoever called */
  const logged = async (action: string, row: EventRow): Promise<void> =>
    recordSharedWrite(prisma, access, {
      action,
      category: "calendar",
      resourceType: "calendar_event",
      resourceId: row.id,
      resourceName: row.title,
      recipientName,
    });

  const inside = <T>(work: () => Promise<T>): Promise<T> =>
    withShare(access, async () => {
      await beforeWrite(access);
      return work();
    });

  return {
    access,
    create: (fields) =>
      inside(async () => {
        // the ceiling is the owner's whole calendar, not the part that is open
        const total = await runAsSystem(() =>
          prisma.calendarEvent.count({ where: { userId: access.ownerId } }),
        );
        if (total >= MAX_EVENTS)
          throw new AppError(CalendarErrors.CALENDAR_EVENT_LIMIT_REACHED, {
            params: { limit: MAX_EVENTS },
          });
        const row = await createEvent(prisma, owner, {
          ...fields,
          calendarId: access.resourceId,
          reminders: [],
          ref: null,
        });
        await logged("calendar.event.create", row);
        return row;
      }),
    update: (eventId, patch) =>
      inside(async () => {
        await ownEvent(eventId);
        const changed = await updateEvent(prisma, owner, eventId, {
          ...patch,
          calendarId: undefined,
          reminders: undefined,
          ref: undefined,
        });
        await logged("calendar.event.update", changed.after);
        return changed;
      }),
    remove: (eventId, target) =>
      inside(async () => {
        await ownEvent(eventId);
        const row = await deleteEvent(prisma, owner, eventId, target);
        await logged("calendar.event.delete", row);
        return row;
      }),
  };
}

export const noteWriters = (prisma: Database, ownerId: string): Promise<void> =>
  noteSharedWriters(prisma, { ownerId, space: CORE_SPACE, kind: SHARED_KIND });
