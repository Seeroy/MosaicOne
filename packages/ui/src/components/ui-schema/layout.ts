import type { TimelineItem } from "@mosaic/renderer";

const DAY_MINUTES = 24 * 60;
const STEP = 30;
/** the ribbon never shrinks below a working day, whatever falls on it */
const WORK_FROM = 8 * 60;
const WORK_TO = 20 * 60;

const minutesOf = (time: string): number =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const clock = (minutes: number): string => `${String(minutes / 60).padStart(2, "0")}:00`;

interface TimelinePill {
  item: TimelineItem;
  /** zero based half hour from the start of the ribbon */
  column: number;
  span: number;
  lane: number;
}

export interface TimelineLayout {
  /** minutes of the day, both on an even hour */
  from: number;
  to: number;
  pills: TimelinePill[];
  hours: string[];
  /** where "now" falls, as a part of the width; null outside the ribbon */
  now: number | null;
}

/** Items on half hour columns; each takes the first lane that is free at its start, so nothing is hidden */
export function timelineLayout(
  items: readonly TimelineItem[],
  now: string | undefined,
): TimelineLayout {
  const timed = items
    .map((item) => {
      const start = Math.floor(minutesOf(item.start) / STEP) * STEP;
      // an item without an end, or one that runs past midnight, still takes a pill of an hour
      const raw = item.end === undefined ? 0 : minutesOf(item.end);
      const end = raw > start ? Math.ceil(raw / STEP) * STEP : Math.min(start + 60, DAY_MINUTES);
      return { item, start, end };
    })
    .toSorted((a, b) => a.start - b.start || a.end - b.end);
  const earliest = Math.min(WORK_FROM, ...timed.map((pill) => pill.start));
  const latest = Math.max(WORK_TO, ...timed.map((pill) => pill.end));
  const from = Math.floor(earliest / 120) * 120;
  const to = Math.min(Math.ceil(latest / 120) * 120, DAY_MINUTES);
  const lanes: number[] = [];
  const pills = timed.map(({ item, start, end }) => {
    const free = lanes.findIndex((until) => until <= start);
    const lane = free === -1 ? lanes.length : free;
    lanes[lane] = end;
    return { item, column: (start - from) / STEP, span: (end - start) / STEP, lane };
  });
  const minute = now === undefined ? null : minutesOf(now);
  return {
    from,
    to,
    pills,
    hours: Array.from({ length: (to - from) / 120 + 1 }, (_, index) => clock(from + index * 120)),
    now: minute === null || minute < from || minute > to ? null : (minute - from) / (to - from),
  };
}

/** The weeks of a month `YYYY-MM`, Monday first; a day outside the month is null */
export function monthWeeks(month: string): Array<Array<string | null>> {
  const first = new Date(`${month}-01T00:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, index) => `${month}-${String(index + 1).padStart(2, "0")}`),
  ];
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

/** Short names of the days of a week, Monday first */
export function weekdayNames(locale: string): string[] {
  const format = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  // the 5th of January 1970 was a Monday
  return Array.from({ length: 7 }, (_, day) => format.format(new Date(Date.UTC(1970, 0, 5 + day))));
}
