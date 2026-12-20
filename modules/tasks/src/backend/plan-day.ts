import { type ModuleCtx, utcToLocal } from "@mosaic/sdk";
import type { DayShape, Interval } from "./planner.ts";
import { dayBounds, minuteOf } from "./plan-time.ts";
import { hoursOn, type PlanSettings } from "./settings.ts";

/** The events of the day as minutes of it; all-day events do not take hours */
export const busyOn = async (
  ctx: ModuleCtx,
  userId: string,
  date: string,
  timeZone: string,
): Promise<Array<Interval & { title: string }>> => {
  const [from, to] = dayBounds(date, timeZone);
  const events = await ctx.calendar.events({
    userId,
    from: from.toISOString(),
    to: to.toISOString(),
  });
  const minute = (instant: string): number => {
    const local = utcToLocal(new Date(instant), timeZone);
    if (local.slice(0, 10) < date) return 0;
    return local.slice(0, 10) > date ? 1440 : minuteOf(local.slice(11));
  };
  return events
    .filter((event) => event.busy && !event.allDay)
    .map((event) => ({
      start: minute(event.startsAt),
      end: minute(event.endsAt),
      title: event.title,
    }))
    .filter((event) => event.end > event.start)
    .toSorted((a, b) => a.start - b.start);
};

export const shapeOf = (
  settings: PlanSettings,
  date: string,
  busy: readonly Interval[],
): DayShape => ({
  window: hoursOn(settings, date),
  lunch: settings.lunch,
  busy,
  buffer: settings.buffer,
  load: settings.load,
});

/** The minute of the day it is now, when the day is today */
export const nowOn = (date: string, timeZone: string): number => {
  const local = utcToLocal(new Date(), timeZone);
  return local.slice(0, 10) === date ? minuteOf(local.slice(11)) : 0;
};
