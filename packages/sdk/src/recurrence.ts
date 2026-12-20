import { zonedToUtc } from "./time.ts";

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const MAX_STEPS = 20_000;

export interface Rule {
  freq: "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";
  interval: number;
  /** 0 is Sunday; weekly rules only */
  byDay: number[];
  /** the number of occurrences, the excluded ones included, as RFC 5545 counts them */
  count: number | null;
  /** the last wall-clock moment an occurrence may start, a bare date means the whole day */
  until: string | null;
}

const MAX_COUNT = 5_000;

const pad = (n: number): string => String(n).padStart(2, "0");

/** `20261231`, `20261231T180000`, `2026-12-31` or `2026-12-31T18:00` (a trailing Z is read as wall clock) */
function parseUntil(value: string): string {
  const match = /^(\d{4})-?(\d{2})-?(\d{2})(?:T(\d{2}):?(\d{2})(?::?\d{2})?Z?)?$/.exec(value);
  if (!match) throw new Error(`UNTIL ${value} is not a date`);
  const [, y, mo, d, h, mi] = match;
  return `${y}-${mo}-${d}T${h ?? "23"}:${mi ?? "59"}`;
}

/** anything outside this subset is refused, so a rule never silently turns into another one */
export function parseRule(text: string): Rule {
  const parts = new Map<string, string>();
  for (const piece of text.replace(/^RRULE:/, "").split(";")) {
    const [key, value] = piece.split("=");
    if (!key || value === undefined || value === "")
      throw new Error(`Bad recurrence rule: ${text}`);
    parts.set(key.toUpperCase(), value.toUpperCase());
  }
  for (const key of parts.keys()) {
    if (!["FREQ", "INTERVAL", "BYDAY", "COUNT", "UNTIL"].includes(key))
      throw new Error(`Recurrence part ${key} is not supported`);
  }
  const freq = parts.get("FREQ");
  if (freq !== "DAILY" && freq !== "WEEKLY" && freq !== "MONTHLY" && freq !== "YEARLY") {
    throw new Error("FREQ must be DAILY, WEEKLY, MONTHLY or YEARLY");
  }
  const interval = parts.has("INTERVAL") ? Number(parts.get("INTERVAL")) : 1;
  if (!Number.isInteger(interval) || interval < 1 || interval > 366)
    throw new Error("INTERVAL must be 1 to 366");
  if (parts.has("COUNT") && parts.has("UNTIL"))
    throw new Error("COUNT and UNTIL exclude each other");
  const count = parts.has("COUNT") ? Number(parts.get("COUNT")) : null;
  if (count !== null && (!Number.isInteger(count) || count < 1 || count > MAX_COUNT))
    throw new Error(`COUNT must be 1 to ${MAX_COUNT}`);
  const until = parts.has("UNTIL") ? parseUntil(parts.get("UNTIL") ?? "") : null;
  const byDay = (parts.get("BYDAY") ?? "")
    .split(",")
    .filter((day) => day !== "")
    .map((day) => {
      const index = WEEKDAYS.findIndex((weekday) => weekday === day);
      if (index < 0) throw new Error(`Unknown weekday ${day}`);
      return index;
    });
  if (byDay.length > 0 && freq !== "WEEKLY") throw new Error("BYDAY works with FREQ=WEEKLY only");
  return { freq, interval, byDay: [...new Set(byDay)].toSorted((a, b) => a - b), count, until };
}

const dayMs = 24 * 60 * 60 * 1000;

interface Day {
  y: number;
  m: number;
  d: number;
}

const toUtcMs = ({ y, m, d }: Day): number => Date.UTC(y, m - 1, d);
const fromUtcMs = (ms: number): Day => {
  const date = new Date(ms);
  return { y: date.getUTCFullYear(), m: date.getUTCMonth() + 1, d: date.getUTCDate() };
};
const sameDay = (day: Day): boolean => fromUtcMs(toUtcMs(day)).d === day.d;

/** Calendar days of the rule, in order, from the start day; the wall time is applied by the caller */
function* days(rule: Rule, start: Day): Generator<Day> {
  const startMs = toUtcMs(start);
  switch (rule.freq) {
    case "DAILY":
      for (let k = 0; ; k += 1) yield fromUtcMs(startMs + k * rule.interval * dayMs);
    case "WEEKLY": {
      const weekdays = rule.byDay.length > 0 ? rule.byDay : [new Date(startMs).getUTCDay()];
      // weeks count from the Monday of the start week
      const mondayMs = startMs - ((new Date(startMs).getUTCDay() + 6) % 7) * dayMs;
      for (let week = 0; ; week += 1) {
        for (const weekday of weekdays.toSorted((a, b) => ((a + 6) % 7) - ((b + 6) % 7))) {
          const ms = mondayMs + (week * rule.interval * 7 + ((weekday + 6) % 7)) * dayMs;
          if (ms >= startMs) yield fromUtcMs(ms);
        }
      }
    }
    case "MONTHLY":
      for (let k = 0; ; k += 1) {
        const index = start.m - 1 + k * rule.interval;
        const day = { y: start.y + Math.floor(index / 12), m: (index % 12) + 1, d: start.d };
        // a month without that day is skipped, as RRULE does
        if (sameDay(day)) yield day;
      }
    case "YEARLY":
      for (let k = 0; ; k += 1) {
        const day = { y: start.y + k * rule.interval, m: start.m, d: start.d };
        if (sameDay(day)) yield day;
      }
    default:
      rule.freq satisfies never;
  }
}

export interface Occurrence {
  /** the wall clock of the occurrence, `YYYY-MM-DDTHH:mm`: also its identity in an exception list */
  local: string;
  instant: Date;
}

/** counted on the wall clock of the zone, so 10:00 stays 10:00 across a clock change */
export function* occurrences(
  ruleText: string,
  localStart: string,
  timeZone: string,
): Generator<Occurrence> {
  const rule = parseRule(ruleText);
  const [datePart, timePart] = localStart.split("T");
  const [y, m, d] = (datePart ?? "").split("-").map(Number);
  if (!timePart || y === undefined || m === undefined || d === undefined) {
    throw new Error(`Not a local date and time: ${localStart}`);
  }
  let steps = 0;
  let emitted = 0;
  for (const day of days(rule, { y, m, d })) {
    steps += 1;
    if (steps > MAX_STEPS) return;
    const local = `${day.y}-${pad(day.m)}-${pad(day.d)}T${timePart}`;
    if (rule.until !== null && local > rule.until) return;
    emitted += 1;
    if (rule.count !== null && emitted > rule.count) return;
    yield { local, instant: zonedToUtc(local, timeZone) };
  }
}

/** null when the rule has ended or nothing comes within the horizon */
export function nextOccurrence(
  ruleText: string,
  localStart: string,
  timeZone: string,
  after: Date,
  exdates: readonly string[] = [],
): Date | null {
  const skip = new Set(exdates);
  for (const occurrence of occurrences(ruleText, localStart, timeZone)) {
    if (occurrence.instant.getTime() > after.getTime() && !skip.has(occurrence.local))
      return occurrence.instant;
  }
  return null;
}

/** `limit` keeps a daily rule from filling memory */
export function occurrencesBetween(
  ruleText: string,
  localStart: string,
  timeZone: string,
  from: Date,
  to: Date,
  exdates: readonly string[] = [],
  limit = 1000,
): Occurrence[] {
  const skip = new Set(exdates);
  const found: Occurrence[] = [];
  for (const occurrence of occurrences(ruleText, localStart, timeZone)) {
    if (occurrence.instant.getTime() >= to.getTime()) break;
    if (occurrence.instant.getTime() >= from.getTime() && !skip.has(occurrence.local)) {
      found.push(occurrence);
      if (found.length >= limit) break;
    }
  }
  return found;
}

type Unit = Rule["freq"];

const WORDS = {
  ru: {
    every: {
      DAILY: "каждый день",
      WEEKLY: "каждую неделю",
      MONTHLY: "каждый месяц",
      YEARLY: "каждый год",
    },
    units: {
      DAILY: { one: "день", few: "дня", many: "дней" },
      WEEKLY: { one: "неделю", few: "недели", many: "недель" },
      MONTHLY: { one: "месяц", few: "месяца", many: "месяцев" },
      YEARLY: { one: "год", few: "года", many: "лет" },
    },
    // "21 день" is said with its own form of "every"
    interval: (n: number, unit: string, single: boolean, kind: Unit) =>
      `${single ? (kind === "WEEKLY" ? "каждую" : "каждый") : "каждые"} ${n} ${unit}`,
    onDays: (list: string) => `по ${list}`,
    until: (day: string) => `до ${day}`,
    times: (n: number) => `всего раз: ${n}`,
  },
  en: {
    every: {
      DAILY: "every day",
      WEEKLY: "every week",
      MONTHLY: "every month",
      YEARLY: "every year",
    },
    units: {
      DAILY: { one: "day", few: "days", many: "days" },
      WEEKLY: { one: "week", few: "weeks", many: "weeks" },
      MONTHLY: { one: "month", few: "months", many: "months" },
      YEARLY: { one: "year", few: "years", many: "years" },
    },
    interval: (n: number, unit: string) => `every ${n} ${unit}`,
    onDays: (list: string) => `on ${list}`,
    until: (day: string) => `until ${day}`,
    times: (n: number) => `${n} times in all`,
  },
} as const;

/** The rule in the owner's words: "every 2 weeks on Mon, Wed". Anything unreadable is shown as it is written */
export function describeRule(rule: string, locale: string): string {
  let parsed: Rule;
  try {
    parsed = parseRule(rule);
  } catch {
    return rule;
  }
  const language = locale === "en" ? "en" : "ru";
  const words = WORDS[language];
  const plural = new Intl.PluralRules(language).select(parsed.interval);
  const form = plural === "one" ? "one" : plural === "few" ? "few" : "many";
  const head =
    parsed.interval === 1
      ? words.every[parsed.freq]
      : words.interval(
          parsed.interval,
          words.units[parsed.freq][form],
          form === "one",
          parsed.freq,
        );
  const parts: string[] = [head];
  if (parsed.byDay.length > 0) {
    const name = new Intl.DateTimeFormat(language, { weekday: "short", timeZone: "UTC" });
    // 2026-11-29 is a Sunday, weekday 0 of the rule
    const weekdays = parsed.byDay
      .toSorted((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
      .map((day) => name.format(new Date(Date.UTC(2026, 10, 29 + day))));
    parts.push(words.onDays(weekdays.join(", ")));
  }
  if (parsed.until !== null) {
    const day = new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    }).format(new Date(`${parsed.until.slice(0, 10)}T00:00:00Z`));
    parts.push(words.until(day));
  }
  if (parsed.count !== null) parts.push(words.times(parsed.count));
  return parts.join(" ");
}
