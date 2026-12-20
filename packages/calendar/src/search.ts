import { type CoreSearchProvider, snippetAround } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { utcToLocal } from "@mosaic/scheduler";
import { type EventRecord, type ExceptionRecord, expandEvent, type Occurrence } from "./expand.ts";
import { dateOf } from "./local.ts";
import { notFromHidden } from "./origin.ts";
import { toExceptionRecord, toRecord } from "./records.ts";
import { noteWriters, sharedMatches } from "./shared.ts";

const MATCHED_EVENTS = 200;
const WINDOW_MS = 400 * 86_400_000;

const textOf = (item: Pick<Occurrence, "title" | "location" | "notes">): string =>
  [item.title, item.location, item.notes].filter((part) => part !== "").join("\n");

/** the next occurrence that holds the words, else the latest past one */
export function occurrenceToShow(
  event: EventRecord,
  exceptions: readonly ExceptionRecord[],
  query: string,
  now: Date,
): Occurrence | null {
  const around = (from: Date, to: Date): Occurrence[] => expandEvent(event, exceptions, from, to);
  const needle = query.toLowerCase();
  const found = [
    ...around(new Date(now.getTime() - WINDOW_MS), new Date(now.getTime() + WINDOW_MS)),
    ...around(event.startsAt, new Date(event.startsAt.getTime() + WINDOW_MS)),
    ...exceptions.flatMap((item) =>
      item.startsAt && item.endsAt ? around(item.startsAt, item.endsAt) : [],
    ),
  ]
    .filter((item) => textOf(item).toLowerCase().includes(needle))
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  return found.find((item) => item.endsAt > now) ?? found.at(-1) ?? null;
}

/** Upcoming first with the soonest on top, then the past with the latest on top */
const byNearness =
  (now: Date) =>
  (a: Occurrence, b: Occurrence): number => {
    const ahead = Number(b.endsAt > now) - Number(a.endsAt > now);
    if (ahead !== 0) return ahead;
    const order = a.startsAt.getTime() - b.startsAt.getTime();
    return a.endsAt > now ? order : -order;
  };

function whenOf(item: Occurrence, locale: string, timeZone: string): string {
  // an all-day event is a date and not a moment, so no zone may move it
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    ...(item.allDay ? { timeZone: "UTC" } : { timeStyle: "short", timeZone }),
  }).format(item.allDay ? new Date(`${dateOf(item.startLocal)}T00:00:00Z`) : item.startsAt);
}

type Hit = Awaited<ReturnType<CoreSearchProvider["search"]>>[number];

/** the events of calendars others shared that hold the words, each marked with its owner, never linked as a record */
async function sharedHits(
  prisma: Database,
  request: { userId: string; query: string; limit: number; locale: string; timeZone: string },
  now: Date,
): Promise<Hit[]> {
  const matches = await sharedMatches(prisma, request.userId, request.query, MATCHED_EVENTS);
  return matches
    .flatMap(({ event, exceptions, calendar }) => {
      const shown = occurrenceToShow(event, exceptions, request.query, now);
      return shown ? [{ shown, calendar }] : [];
    })
    .toSorted((a, b) => byNearness(now)(a.shown, b.shown))
    .slice(0, request.limit)
    .map(({ shown, calendar }): Hit => {
      const day = dateOf(
        shown.allDay ? shown.startLocal : utcToLocal(shown.startsAt, request.timeZone),
      );
      const link = new URLSearchParams({ view: "day", date: day, event: shown.key });
      return {
        id: shown.key,
        title: shown.title,
        snippet: `${calendar.ownerName} · ${whenOf(shown, request.locale, request.timeZone)}`,
        path: `/calendar?${link.toString()}`,
      };
    });
}

export function calendarSearch(
  prisma: Database,
  clock: () => Date = () => new Date(),
): CoreSearchProvider {
  return {
    source: "calendar",
    title: { ru: "События", en: "Events" },
    async search({ userId, query, limit, locale, timeZone, hidden }) {
      await noteWriters(prisma, userId);
      const contains = { contains: query, mode: "insensitive" } as const;
      const words = [{ title: contains }, { location: contains }, { notes: contains }];
      const rows = await prisma.calendarEvent.findMany({
        where: {
          userId,
          OR: [...words, { exceptions: { some: { kind: "modified", OR: words } } }],
          ...(hidden && { AND: notFromHidden(hidden) }),
        },
        include: { exceptions: true },
        orderBy: { startsAt: "desc" },
        take: MATCHED_EVENTS,
      });
      const now = clock();
      const own = rows
        .flatMap(({ exceptions, ...row }) => {
          const records = exceptions.map(toExceptionRecord);
          const shown = occurrenceToShow(toRecord(row), records, query, now);
          return shown ? [shown] : [];
        })
        .toSorted(byNearness(now))
        .slice(0, limit)
        .map((item): Hit => {
          const day = dateOf(item.allDay ? item.startLocal : utcToLocal(item.startsAt, timeZone));
          const rest = [item.location, item.notes].filter((part) => part !== "").join("\n");
          const link = new URLSearchParams({ view: "day", date: day, event: item.key });
          const when = whenOf(item, locale, timeZone);
          return {
            id: item.eventId,
            title: item.title,
            snippet: rest === "" ? when : `${when}, ${snippetAround(rest, query)}`,
            path: `/calendar?${link.toString()}`,
            ref: { type: "calendar.occurrence", id: item.key },
          };
        });
      // what others shared comes after the own events and only to whoever the entry opens it for
      const shared = await sharedHits(prisma, { userId, query, limit, locale, timeZone }, now);
      return [...own, ...shared].slice(0, limit);
    },
  };
}
