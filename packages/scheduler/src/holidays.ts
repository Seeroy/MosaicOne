import { nextOccurrence, parseRule, utcToLocal } from "@mosaic/sdk";
import { isDayOff } from "./production-calendar.ts";

const MONDAY_TO_FRIDAY = [1, 2, 3, 4, 5];

/** Monday to Friday of every week, the only rule the production calendar applies to */
export function isWeekdaysRule(rrule: string): boolean {
  try {
    const { freq, interval, byDay } = parseRule(rrule);
    const days = new Set(byDay);
    return (
      freq === "WEEKLY" &&
      interval === 1 &&
      days.size === MONDAY_TO_FRIDAY.length &&
      MONDAY_TO_FRIDAY.every((day) => days.has(day))
    );
  } catch {
    return false;
  }
}

export interface Repeat {
  rrule: string;
  /** the wall-clock anchor of the repeat, `YYYY-MM-DDTHH:mm` */
  localStart: string;
  timeZone: string;
  exdates?: readonly string[] | undefined;
  skipHolidays: boolean;
}

/** True when an occurrence at `instant` is left out as a day off */
export const fallsOnDayOff = (
  repeat: Pick<Repeat, "rrule" | "timeZone" | "skipHolidays">,
  instant: Date,
): boolean =>
  repeat.skipHolidays &&
  isWeekdaysRule(repeat.rrule) &&
  isDayOff(utcToLocal(instant, repeat.timeZone).slice(0, 10));

/** The first occurrence after `after` that is not left out, null when the repeat is over */
export function nextRun(repeat: Repeat, after: Date): Date | null {
  const following = (from: Date): Date | null =>
    nextOccurrence(repeat.rrule, repeat.localStart, repeat.timeZone, from, repeat.exdates);
  let next = following(after);
  while (next && fallsOnDayOff(repeat, next)) next = following(next);
  return next;
}
