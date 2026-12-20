import type { ModuleCtx } from "@mosaic/sdk";
import type { Interval } from "./planner.ts";

export interface PlanSettings {
  /** the working hours of each weekday, 0 is Sunday; null is a day off */
  hours: ReadonlyArray<Interval | null>;
  lunch: Interval | null;
  buffer: number;
  load: number;
  /** minutes a task without an estimate takes */
  estimate: number;
  /** tasks a day of the week plan takes at most */
  perDay: number;
}

const DAY_KEYS = [
  "hoursSun",
  "hoursMon",
  "hoursTue",
  "hoursWed",
  "hoursThu",
  "hoursFri",
  "hoursSat",
] as const;

const RANGE = /^\s*([01]?\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]?\d|2[0-4]):([0-5]\d)\s*$/;

/** "10:00-19:00" as minutes of a day, empty means none, unreadable takes the default */
function parseHours(value: unknown, fallback: string): Interval | null {
  const text = typeof value === "string" ? value : fallback;
  if (text.trim() === "") return null;
  const match = RANGE.exec(text);
  const interval = match && {
    start: Number(match[1]) * 60 + Number(match[2]),
    end: Math.min(Number(match[3]) * 60 + Number(match[4]), 24 * 60),
  };
  if (interval && interval.end > interval.start) return interval;
  return text === fallback ? null : parseHours(fallback, fallback);
}

const within = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.round(value)))
    : fallback;

export async function planSettings(config: ModuleCtx["config"]): Promise<PlanSettings> {
  const values = await config.all();
  return {
    hours: DAY_KEYS.map((key) =>
      parseHours(values[key], key === "hoursSun" || key === "hoursSat" ? "" : "10:00-19:00"),
    ),
    lunch: parseHours(values["lunch"], "13:00-14:00"),
    buffer: within(values["bufferMinutes"], 10, 0, 120),
    load: within(values["loadPercent"], 80, 10, 100),
    estimate: within(values["estimateMinutes"], 30, 5, 480),
    perDay: within(values["tasksPerDay"], 5, 1, 50),
  };
}

export const hoursOn = (settings: PlanSettings, date: string): Interval | null =>
  settings.hours[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? null;
