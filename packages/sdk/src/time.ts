const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export const isLocalDateTime = (value: string): boolean => {
  const match = LOCAL.exec(value);
  if (!match) return false;
  const [, y, mo, d, h, mi] = match.map(Number);
  const date = new Date(Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === (mo ?? 1) - 1 &&
    date.getUTCDate() === d &&
    (h ?? 0) < 24 &&
    (mi ?? 0) < 60
  );
};

export const isTimeZone = (value: string): boolean => {
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
};

/** UTC-shaped, so the difference to the instant is the offset of the zone */
function wallClockMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const field = (type: string): number => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(
    field("year"),
    field("month") - 1,
    field("day"),
    field("hour"),
    field("minute"),
    field("second"),
  );
}

/** a skipped hour moves forward past the jump, a repeated one takes the first */
export function zonedToUtc(local: string, timeZone: string): Date {
  const match = LOCAL.exec(local);
  if (!match) throw new Error(`Not a local date and time: ${local}`);
  const [, y, mo, d, h, mi] = match.map(Number);
  const asUtc = Date.UTC(y ?? 0, (mo ?? 1) - 1, d ?? 1, h ?? 0, mi ?? 0);
  // the offset at the guess, then at the corrected guess: two passes settle every zone change
  let guess = asUtc - (wallClockMs(new Date(asUtc), timeZone) - asUtc);
  guess = asUtc - (wallClockMs(new Date(guess), timeZone) - guess);
  const result = new Date(guess);
  // a gap: the zone shows another wall time than asked, so shift forward by the difference
  const shown = wallClockMs(result, timeZone);
  return shown === asUtc ? result : new Date(guess + (asUtc - shown));
}

/** The wall clock of an instant in a time zone, `YYYY-MM-DDTHH:mm` */
export function utcToLocal(instant: Date, timeZone: string): string {
  return new Date(wallClockMs(instant, timeZone)).toISOString().slice(0, 16);
}

/** The calendar day of `now` in a time zone, `YYYY-MM-DD`: "today" is the owner's day, not the server's */
export const todayIn = (timeZone: string, now: Date = new Date()): string =>
  utcToLocal(now, timeZone).slice(0, 10);

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** `2026-02-30` matches the pattern but is not a day */
export function isRealDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00Z`);
  // the 13th month is no date at all, and toISOString throws on it
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(day);
}

const MOMENT = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/;
const NEAR = {
  ru: ["вчера", "сегодня", "завтра"],
  en: ["yesterday", "today", "tomorrow"],
} as const;

/** a value of another shape comes back as written */
export function describeWhen(
  value: string,
  timeZone: string,
  locale: string,
  now: Date = new Date(),
): string {
  if (!MOMENT.test(value)) return value;
  const language = locale === "en" ? "en" : "ru";
  const [day = "", time] = value.split("T");
  const today = todayIn(timeZone, now);
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  const away = Math.round((date.getTime() - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  const words =
    NEAR[language][away + 1] ??
    new Intl.DateTimeFormat(language === "en" ? "en-GB" : "ru-RU", {
      timeZone: "UTC",
      day: "numeric",
      month: "long",
      ...(day.slice(0, 4) !== today.slice(0, 4) && { year: "numeric" }),
    })
      .format(date)
      .replace(" г.", "");
  if (time === undefined) return words;
  return language === "en" ? `${words} at ${time}` : `${words} ${time}`;
}

/** One line of at most `max` characters: line breaks become spaces, a cut ends in "..." */
export function clipLine(value: string, max = 80): string {
  const line = value.replace(/\s+/g, " ").trim();
  return line.length <= max ? line : `${line.slice(0, max - 3).trimEnd()}...`;
}
