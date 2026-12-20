/** A day is `YYYY-MM-DD`, a moment `YYYY-MM-DDTHH:mm`, both in the owner's zone, never the browser's */

export const VIEWS = ["day", "threeDays", "week", "month", "schedule", "year"] as const;
export type View = (typeof VIEWS)[number];

export const isView = (value: string): value is View => VIEWS.some((view) => view === value);

export type WeekStart = 0 | 1 | 6;

const DAY_MS = 86_400_000;

const toMs = (date: string): number => Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
const fromMs = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export const addDays = (date: string, days: number): string => fromMs(toMs(date) + days * DAY_MS);

export const daysBetween = (from: string, to: string): number =>
  Math.round((toMs(to) - toMs(from)) / DAY_MS);

/** 0 is Sunday */
export const weekdayOf = (date: string): number => new Date(toMs(date)).getUTCDay();

export const startOfWeek = (date: string, weekStart: WeekStart): string =>
  addDays(date, -((weekdayOf(date) - weekStart + 7) % 7));

export const startOfMonth = (date: string): string => `${date.slice(0, 7)}-01`;

/** Same day of another month, clamped to its last day */
export function addMonths(date: string, months: number): string {
  const [y = 1970, m = 1, d = 1] = date.split("-").map(Number);
  const index = y * 12 + (m - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** ISO 8601 week number */
export function isoWeek(date: string): number {
  const thursday = addDays(date, 3 - ((weekdayOf(date) + 6) % 7));
  const jan1 = `${thursday.slice(0, 4)}-01-01`;
  return Math.floor(daysBetween(jan1, thursday) / 7) + 1;
}

const parts = (instant: Date, timeZone: string): Record<string, string> => {
  const found: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(instant))
    found[part.type] = part.value;
  return found;
};

/** `YYYY-MM-DDTHH:mm` in the given zone */
export function wallOf(instant: Date, timeZone: string): string {
  const p = parts(instant, timeZone);
  return `${p["year"]}-${p["month"]}-${p["day"]}T${p["hour"]}:${p["minute"]}`;
}

export const todayIn = (timeZone: string, now: Date = new Date()): string =>
  wallOf(now, timeZone).slice(0, 10);

/** `YYYY-MM-DDTHH:mm` */
export const addMinutes = (wall: string, minutes: number): string =>
  new Date(Date.parse(`${wall.slice(0, 16)}:00Z`) + minutes * 60_000).toISOString().slice(0, 16);

export const diffMinutes = (from: string, to: string): number =>
  Math.round(
    (Date.parse(`${to.slice(0, 16)}:00Z`) - Date.parse(`${from.slice(0, 16)}:00Z`)) / 60_000,
  );

export const minutesOf = (wall: string): number =>
  Number(wall.slice(11, 13)) * 60 + Number(wall.slice(14, 16));

export interface ViewSettings {
  weekStart: WeekStart;
  showWeekends: boolean;
}

const isWeekend = (date: string): boolean => {
  const day = weekdayOf(date);
  return day === 0 || day === 6;
};

/** The columns of a day grid, or the days of a week row */
export function columnsOf(view: View, date: string, settings: ViewSettings): string[] {
  switch (view) {
    case "day":
      return [date];
    case "threeDays":
      return [date, addDays(date, 1), addDays(date, 2)];
    case "week": {
      const first = startOfWeek(date, settings.weekStart);
      const days = Array.from({ length: 7 }, (_, index) => addDays(first, index));
      return settings.showWeekends ? days : days.filter((day) => !isWeekend(day));
    }
    case "month":
    case "schedule":
    case "year":
      return [date];
    default:
      return view satisfies never;
  }
}

/** Always six rows, starting from the week with the 1st */
export function monthGrid(date: string, settings: ViewSettings): string[][] {
  const first = startOfWeek(startOfMonth(date), settings.weekStart);
  return Array.from({ length: 6 }, (_, week) => {
    const days = Array.from({ length: 7 }, (_day, index) => addDays(first, week * 7 + index));
    return settings.showWeekends ? days : days.filter((day) => !isWeekend(day));
  });
}

export const SCHEDULE_DAYS = 30;

/** First and last day to request, inclusive */
export function fetchRange(
  view: View,
  date: string,
  settings: ViewSettings,
): { from: string; to: string } {
  switch (view) {
    case "day":
    case "threeDays":
    case "week": {
      const days =
        view === "week"
          ? columnsOf("week", date, { ...settings, showWeekends: true })
          : columnsOf(view, date, settings);
      return { from: days[0] ?? date, to: days[days.length - 1] ?? date };
    }
    case "month": {
      const weeks = monthGrid(date, { ...settings, showWeekends: true });
      return { from: weeks[0]?.[0] ?? date, to: weeks[5]?.[6] ?? date };
    }
    case "schedule":
      return { from: date, to: addDays(date, SCHEDULE_DAYS - 1) };
    case "year":
      return { from: `${date.slice(0, 4)}-01-01`, to: `${date.slice(0, 4)}-12-31` };
    default:
      return view satisfies never;
  }
}

/** The date after a step of one period forwards (1) or back (-1) */
export function shiftPeriod(view: View, date: string, direction: 1 | -1): string {
  switch (view) {
    case "day":
      return addDays(date, direction);
    case "threeDays":
      return addDays(date, 3 * direction);
    case "week":
      return addDays(date, 7 * direction);
    case "month":
      return addMonths(date, direction);
    case "schedule":
      return addDays(date, 7 * direction);
    case "year":
      return addMonths(date, 12 * direction);
    default:
      return view satisfies never;
  }
}

export function formatDay(
  date: string,
  locale: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const yearOf = (date: string): string => date.slice(0, 4);

/** Title over the grid */
export function periodTitle(
  view: View,
  date: string,
  locale: string,
  settings: ViewSettings,
): string {
  // next to a day the month needs the genitive form
  const dayMonth = (d: string): string => formatDay(d, locale, { day: "numeric", month: "long" });
  switch (view) {
    case "day":
      return formatDay(date, locale, { day: "numeric", month: "long", year: "numeric" });
    case "year":
      return yearOf(date);
    case "month":
      return capitalize(
        formatDay(date, locale, { month: "long", year: "numeric" }).replace(/\s*г\.$/, ""),
      );
    case "threeDays":
    case "week":
    case "schedule": {
      const { from, to } =
        view === "schedule"
          ? { from: date, to: addDays(date, 6) }
          : fetchRange(view, date, { ...settings, showWeekends: true });
      if (from.slice(0, 7) === to.slice(0, 7))
        return `${Number(from.slice(8, 10))}–${dayMonth(to)} ${yearOf(to)}`;
      if (yearOf(from) === yearOf(to)) return `${dayMonth(from)} – ${dayMonth(to)} ${yearOf(to)}`;
      return `${dayMonth(from)} ${yearOf(from)} – ${dayMonth(to)} ${yearOf(to)}`;
    }
    default:
      return view satisfies never;
  }
}

const pad = (n: number): string => String(n).padStart(2, "0");

/** `HH:mm`, or "3:00 PM" style for a 12-hour clock */
export function formatClock(minutes: number, hour24: boolean): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  if (hour24) return `${pad(h)}:${pad(m)}`;
  const suffix = h < 12 ? "AM" : "PM";
  return `${h % 12 === 0 ? 12 : h % 12}${m === 0 ? "" : `:${pad(m)}`} ${suffix}`;
}

/** The first days of the twelve months of the year a date is in */
export const monthsOfYear = (date: string): string[] =>
  Array.from({ length: 12 }, (_, index) => `${date.slice(0, 4)}-${pad(index + 1)}-01`);

/** Tint in percent of the accent: 0 for a free day, 10 to 60 by load */
export function densityOf(count: number, busiest: number): number {
  if (count <= 0) return 0;
  if (busiest <= 1) return 25;
  return Math.round(10 + (50 * (Math.min(count, busiest) - 1)) / (busiest - 1));
}

const offsetAt = (instant: number, timeZone: string): number =>
  Date.parse(`${wallOf(new Date(instant), timeZone)}:00Z`) - instant;

/** Converts wall clock time from one zone to another */
export function shiftZone(wall: string, from: string, to: string): string {
  const asUtc = Date.parse(`${wall.slice(0, 16)}:00Z`);
  const guess = asUtc - offsetAt(asUtc, from);
  // second pass handles hours around a DST change
  return wallOf(new Date(asUtc - offsetAt(guess, from)), to);
}
