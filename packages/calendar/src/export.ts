import type { Database } from "@mosaic/core";
import type { IcsItem } from "@mosaic/sdk";
import { buildIcs } from "./ics.ts";
import { displayTimes } from "./records.ts";

export interface CalendarFile {
  calendarId: string;
  name: string;
  ics: string;
}

/** spec 11.7 */
export async function exportCalendars(
  prisma: Database,
  now: Date = new Date(),
): Promise<{ data: unknown; files: CalendarFile[] }> {
  const [calendars, events, settings] = await Promise.all([
    prisma.calendar.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.calendarEvent.findMany({
      orderBy: { startsAt: "asc" },
      include: { exceptions: { orderBy: { originalLocal: "asc" } } },
    }),
    prisma.calendarSetting.findFirst({ select: { data: true } }),
  ]);
  const files = calendars.map((calendar) => {
    const items = events
      .filter((event) => event.calendarId === calendar.id)
      .flatMap((event): IcsItem[] => {
        // the rule names an occurrence by its start, which for a whole day is the date alone
        const moment = (local: string): string => (event.allDay ? local.slice(0, 10) : local);
        const shared = {
          type: "event" as const,
          uid: `${event.id}@mosaic`,
          timeZone: event.timeZone,
          busy: event.busy,
          reminders: event.reminders,
        };
        const series: IcsItem = {
          ...shared,
          ...displayTimes(event),
          title: event.title,
          notes: event.notes,
          location: event.location,
          ...(event.rrule ? { rrule: event.rrule } : {}),
          except: event.exceptions
            .filter((exception) => exception.kind === "cancelled")
            .map((exception) => moment(exception.originalLocal)),
        };
        const moved = event.exceptions.flatMap((exception): IcsItem[] =>
          exception.kind === "modified" && exception.startLocal && exception.endLocal
            ? [
                {
                  ...shared,
                  ...displayTimes({
                    allDay: event.allDay,
                    startLocal: exception.startLocal,
                    endLocal: exception.endLocal,
                  }),
                  recurrenceId: moment(exception.originalLocal),
                  title: exception.title ?? event.title,
                  notes: exception.notes ?? event.notes,
                  location: exception.location ?? event.location,
                },
              ]
            : [],
        );
        return [series, ...moved];
      });
    return {
      calendarId: calendar.id,
      name: calendar.name,
      ics: buildIcs(items, { name: calendar.name, now }),
    };
  });
  return { data: { calendars, events, settings: settings?.data ?? null }, files };
}
