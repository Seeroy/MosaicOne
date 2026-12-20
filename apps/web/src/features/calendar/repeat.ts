/** A rule without a matching preset is kept as `custom`, so editing the title never rewrites it */

export const REPEAT_PRESETS = [
  "none",
  "daily",
  "weekdays",
  "weekly",
  "biweekly",
  "monthly",
  "yearly",
  "custom",
] as const;
type RepeatPreset = (typeof REPEAT_PRESETS)[number];

type RepeatEnd =
  | { kind: "never" }
  | { kind: "count"; count: number }
  | { kind: "until"; date: string };

export interface Repeat {
  preset: RepeatPreset;
  end: RepeatEnd;
  /** the rule as it came, kept for `custom` */
  raw: string | null;
}

export const NO_REPEAT: Repeat = { preset: "none", end: { kind: "never" }, raw: null };

const NAMED = ["daily", "weekdays", "weekly", "biweekly", "monthly", "yearly"] as const;

const BASE: Record<(typeof NAMED)[number], string> = {
  daily: "FREQ=DAILY",
  weekdays: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
  weekly: "FREQ=WEEKLY",
  biweekly: "FREQ=WEEKLY;INTERVAL=2",
  monthly: "FREQ=MONTHLY",
  yearly: "FREQ=YEARLY",
};

export function buildRule(repeat: Repeat): string | null {
  if (repeat.preset === "none") return null;
  if (repeat.preset === "custom") return repeat.raw;
  const end = repeat.end;
  switch (end.kind) {
    case "never":
      return BASE[repeat.preset];
    case "count":
      return `${BASE[repeat.preset]};COUNT=${end.count}`;
    case "until":
      return `${BASE[repeat.preset]};UNTIL=${end.date.replaceAll("-", "")}`;
    default:
      return end satisfies never;
  }
}

const normalise = (rule: string): string =>
  rule
    .replace(/^RRULE:/i, "")
    .split(";")
    .map((part) => part.toUpperCase())
    // the order of the days in BYDAY does not change the rule
    .map((part) =>
      part.startsWith("BYDAY=") ? `BYDAY=${part.slice(6).split(",").toSorted().join(",")}` : part,
    )
    .toSorted()
    .join(";");

export function parseRule(rule: string | null): Repeat {
  if (rule === null) return NO_REPEAT;
  const parts = rule
    .replace(/^RRULE:/i, "")
    .split(";")
    .map((part) => part.toUpperCase());
  const count = parts.find((part) => part.startsWith("COUNT="))?.slice(6);
  const until = parts.find((part) => part.startsWith("UNTIL="))?.slice(6);
  const rest = parts.filter((part) => !part.startsWith("COUNT=") && !part.startsWith("UNTIL="));
  const end: RepeatEnd = count
    ? { kind: "count", count: Number(count) }
    : until && /^\d{8}/.test(until)
      ? { kind: "until", date: `${until.slice(0, 4)}-${until.slice(4, 6)}-${until.slice(6, 8)}` }
      : { kind: "never" };
  const key = normalise(rest.join(";"));
  const preset = NAMED.find((name) => normalise(BASE[name]) === key);
  return preset
    ? { preset, end, raw: rule }
    : { preset: "custom", end: { kind: "never" }, raw: rule };
}

/** Minutes before the start, all-day events count from 00:00 */
export const TIMED_REMINDERS = [0, 5, 10, 15, 30, 60, 120, 1440, 2880, 10_080] as const;
/** 9:00 that morning, 9:00 the day before, two days before, a week before */
export const ALL_DAY_REMINDERS = [-540, 900, 2340, 9540] as const;
