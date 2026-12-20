import { utcToLocal, zonedToUtc } from "@mosaic/sdk";

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const LOOKAHEAD_DAYS = 62;

export interface CronSchedule {
  /** wall clock, `HH:mm` */
  time: string;
  /** the same schedule as the scheduler counts it */
  rrule: string;
  /** 0 is Sunday; empty unless the rule is weekly */
  weekdays: number[];
  /** the day of the month of a monthly rule */
  dayOfMonth: number | null;
}

const pad = (n: number): string => String(n).padStart(2, "0");

function number(field: string, name: string, min: number, max: number): number {
  if (!/^\d+$/.test(field)) throw new Error(`Cron ${name} "${field}" is not a number`);
  const value = Number(field);
  if (value < min || value > max) throw new Error(`Cron ${name} must be ${min} to ${max}`);
  return value;
}

function weekdaysOf(field: string): number[] {
  const days = field.split(",").map((part) => {
    const day = number(part, "day of week", 0, 7);
    // cron writes Sunday as 0 and as 7
    return day === 7 ? 0 : day;
  });
  return [...new Set(days)].toSorted((a, b) => a - b);
}

/** steps, ranges and names are refused, so a rule never silently turns into a different schedule */
export function parseCron(expression: string): CronSchedule {
  const fields = expression.trim().split(/\s+/);
  const [minuteField, hourField, dayField, monthField, weekField] = fields;
  if (
    fields.length !== 5 ||
    minuteField === undefined ||
    hourField === undefined ||
    dayField === undefined ||
    monthField === undefined ||
    weekField === undefined
  ) {
    throw new Error("Cron needs five fields");
  }
  if (monthField !== "*") throw new Error("Cron month must be *: a yearly rule is not supported");
  const time = `${pad(number(hourField, "hour", 0, 23))}:${pad(number(minuteField, "minute", 0, 59))}`;
  if (dayField !== "*" && weekField !== "*") {
    throw new Error("Cron cannot name both a day of the month and a day of the week");
  }
  if (dayField !== "*") {
    return {
      time,
      rrule: "FREQ=MONTHLY",
      weekdays: [],
      dayOfMonth: number(dayField, "day of month", 1, 28),
    };
  }
  if (weekField !== "*") {
    const weekdays = weekdaysOf(weekField);
    return {
      time,
      rrule: `FREQ=WEEKLY;BYDAY=${weekdays.map((day) => WEEKDAYS[day]).join(",")}`,
      weekdays,
      dayOfMonth: null,
    };
  }
  return { time, rrule: "FREQ=DAILY", weekdays: [], dayOfMonth: null };
}

/** The first moment after `now` that the schedule hits, as wall clock `YYYY-MM-DDTHH:mm` in `timeZone` */
export function firstCronLocal(schedule: CronSchedule, timeZone: string, now: Date): string {
  const today = utcToLocal(now, timeZone).slice(0, 10);
  const day = new Date(`${today}T00:00:00Z`);
  for (let step = 0; step <= LOOKAHEAD_DAYS; step += 1) {
    const date = day.toISOString().slice(0, 10);
    const matches =
      schedule.dayOfMonth !== null
        ? day.getUTCDate() === schedule.dayOfMonth
        : schedule.weekdays.length === 0 || schedule.weekdays.includes(day.getUTCDay());
    const at = `${date}T${schedule.time}`;
    if (matches && zonedToUtc(at, timeZone).getTime() > now.getTime()) return at;
    day.setUTCDate(day.getUTCDate() + 1);
  }
  throw new Error("The schedule never fires");
}
