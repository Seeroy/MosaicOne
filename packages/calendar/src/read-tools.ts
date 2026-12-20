import { type CoreTool, defineCoreTool } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { zonedToUtc } from "@mosaic/scheduler";
import { describeWhen } from "@mosaic/sdk";
import { listCalendars } from "./calendars.ts";
import { addDays } from "./local.ts";
import { ownerOf } from "./owner.ts";
import { dayBounds, findFree, listOccurrences } from "./reading.ts";
import { noteWriters, sharedOccurrences } from "./shared.ts";
import { FreeInput, RangeInput } from "./tool-inputs.ts";
import { type OccurrenceView, occurrenceView } from "./views.ts";

const listed = (view: OccurrenceView) => ({
  eventId: view.eventId,
  // name of the occurrence of a repeating event: pass it as `occurrence` to change or delete just this one
  occurrence: view.recurrenceId,
  title: view.title,
  start: view.start,
  end: view.end,
  allDay: view.allDay,
  location: view.location,
  calendarId: view.calendarId,
  recurring: view.recurring,
  busy: view.busy,
});

export function createCalendarReadTools(prisma: Database): CoreTool[] {
  const list = defineCoreTool({
    name: "calendar_list",
    label: { ru: "Смотрю календарь", en: "Look at the calendar" },
    about: ({ from, to }, { timeZone, locale }) => {
      const first = describeWhen(from, timeZone, locale);
      return from === to ? first : `${first} - ${describeWhen(to, timeZone, locale)}`;
    },
    description:
      "What is on the owner's calendar between two days (inclusive), with repeats unrolled, plus the list of calendars. Use it before creating an event, to avoid a clash, and to get the `eventId` that update and delete need.",
    kind: "read",
    input: RangeInput,
    run: async (input, context) => {
      const owner = ownerOf(context);
      await noteWriters(prisma, owner.userId);
      const [calendars, items] = await Promise.all([
        listCalendars(prisma, owner),
        listOccurrences(prisma, {
          ...dayBounds(owner.timeZone, input.from, input.to),
          ...(input.calendarId ? { calendarIds: [input.calendarId] } : {}),
        }),
      ]);
      return {
        timeZone: owner.timeZone,
        calendars: calendars.map((item) => ({
          id: item.id,
          name: item.name,
          isDefault: item.isDefault,
        })),
        events: items.map((item) => listed(occurrenceView(item))),
      };
    },
  });

  const free = defineCoreTool({
    name: "calendar_find_free",
    label: { ru: "Ищу свободное время", en: "Look for free time" },
    about: ({ minutes }, { locale }) => `${minutes} ${locale === "en" ? "min" : "мин"}`,
    description:
      "Find free windows of at least `minutes` inside working hours between two days, skipping busy events. Use it for 'find me 2 hours this week'.",
    kind: "read",
    input: FreeInput,
    run: async (input, context) => {
      const owner = ownerOf(context);
      await noteWriters(prisma, owner.userId);
      const from = new Date(
        Math.max(zonedToUtc(`${input.from}T00:00`, owner.timeZone).getTime(), Date.now()),
      );
      const to = zonedToUtc(addDays(`${input.to}T00:00`, 1), owner.timeZone);
      // only what the owner lets the assistant read and counts in their free time takes part
      const also = await sharedOccurrences(prisma, owner.userId, { from, to, inBrief: true });
      const slots = await findFree(prisma, owner, {
        from,
        to,
        also,
        minutes: input.minutes,
        dayStart: input.dayStart,
        dayEnd: input.dayEnd,
        limit: input.limit,
      });
      return {
        timeZone: owner.timeZone,
        slots: slots.map((slot) => ({
          start: slot.startsAt.toISOString(),
          end: slot.endsAt.toISOString(),
          minutes: Math.round((slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000),
        })),
      };
    },
  });

  return [list, free];
}
