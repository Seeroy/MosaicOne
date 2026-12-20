import { type Database, runAsSystem } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import {
  addDays,
  isLocalDateTime,
  isTimeZone,
  parseRule,
  utcToLocal,
  zonedToUtc,
} from "@mosaic/sdk";
import { fallsOnDayOff, nextRun } from "./holidays.ts";

export interface ScheduleInput {
  userId: string;
  /** "mod:<slug>" or "core": the namespace of `key` */
  source: string;
  /** one schedule per key: scheduling the same key again moves it */
  key: string;
  /** wall-clock time `YYYY-MM-DDTHH:mm` in `timeZone`, which is also where a repeat counts its days */
  at: string;
  timeZone: string;
  rrule?: string | undefined;
  /** wall-clock times of occurrences a repeating schedule skips (EXDATE), `YYYY-MM-DDTHH:mm` */
  exdates?: readonly string[] | undefined;
  /** a repeat with `at` in the past keeps it as the anchor of COUNT and INTERVAL */
  firstFire?: Date | undefined;
  title: string;
  body?: string | undefined;
  /** the notification is not held by quiet hours or focus: for a reminder asked for a certain time */
  urgent?: boolean | undefined;
  /** a rule of Monday to Friday leaves out the days off of the production calendar */
  skipHolidays?: boolean | undefined;
  ref?: Prisma.InputJsonValue | undefined;
  /** a new row starts switched off; an existing one keeps what the owner chose */
  pausedOnCreate?: boolean | undefined;
}

export interface ScheduleStatus {
  fireAt: Date;
  /** a one-off that has fired; a repeating schedule never finishes by itself */
  done: boolean;
  lastFiredAt: Date | null;
}

export class SchedulerInputError extends Error {}

/** Creates or moves the schedule of a key; returns the instant of the first fire */
export async function schedule(prisma: Database, input: ScheduleInput): Promise<Date> {
  if (!isLocalDateTime(input.at))
    throw new SchedulerInputError(`"${input.at}" is not a date and time like 2026-12-03T10:00`);
  if (!isTimeZone(input.timeZone))
    throw new SchedulerInputError(`Unknown time zone ${input.timeZone}`);
  if (input.rrule !== undefined) {
    try {
      parseRule(input.rrule);
    } catch (error: unknown) {
      throw new SchedulerInputError(error instanceof Error ? error.message : "Bad recurrence rule");
    }
  }
  const skipHolidays = input.skipHolidays ?? false;
  let fireAt = input.firstFire ?? zonedToUtc(input.at, input.timeZone);
  if (input.rrule !== undefined) {
    const repeat = {
      rrule: input.rrule,
      localStart: input.at,
      timeZone: input.timeZone,
      exdates: input.exdates,
      skipHolidays,
    };
    if (fallsOnDayOff(repeat, fireAt)) fireAt = nextRun(repeat, fireAt) ?? fireAt;
  }
  const data = {
    fireAt,
    timeZone: input.timeZone,
    rrule: input.rrule ?? null,
    localStart: input.rrule === undefined ? null : input.at,
    exdates: input.rrule === undefined ? [] : [...(input.exdates ?? [])],
    title: input.title,
    body: input.body ?? "",
    urgent: input.urgent ?? false,
    skipHolidays,
    ref: input.ref ?? Prisma.DbNull,
    claimedAt: null,
    doneAt: null,
  };
  // a key is the user's own: two accounts keep their rows of one key side by side
  await runAsSystem(() =>
    prisma.scheduledFire.upsert({
      where: {
        userId_source_key: { userId: input.userId, source: input.source, key: input.key },
      },
      create: {
        userId: input.userId,
        source: input.source,
        key: input.key,
        ...data,
        ...(input.pausedOnCreate && { pausedAt: new Date() }),
      },
      update: data,
    }),
  );
  return fireAt;
}

export async function cancel(
  prisma: Database,
  target: { userId: string; source: string; key: string },
): Promise<boolean> {
  const result = await runAsSystem(() => prisma.scheduledFire.deleteMany({ where: target }));
  return result.count > 0;
}

/** What became of the keys: absent ones were cancelled or never scheduled */
export async function status(
  prisma: Database,
  target: { userId: string; source: string; keys: readonly string[] },
): Promise<Map<string, ScheduleStatus>> {
  if (target.keys.length === 0) return new Map();
  const rows = await runAsSystem(() =>
    prisma.scheduledFire.findMany({
      where: { userId: target.userId, source: target.source, key: { in: [...target.keys] } },
    }),
  );
  return new Map(
    rows.map((row) => [
      row.key,
      { fireAt: row.fireAt, done: row.doneAt !== null, lastFiredAt: row.lastFiredAt },
    ]),
  );
}

/** The next moment after `now` when the wall clock of `timeZone` shows `time` (`HH:mm`), as `YYYY-MM-DDTHH:mm` */
export function nextLocalTime(time: string, timeZone: string, now: Date = new Date()): string {
  const today = utcToLocal(now, timeZone).slice(0, 10);
  const at = `${today}T${time}`;
  if (zonedToUtc(at, timeZone).getTime() > now.getTime()) return at;
  return `${addDays(today, 1)}T${time}`;
}

/** Makes the daily job of a key for every user who has none; a deleted row would come back, hence pause */
export async function ensureDailyJob(
  prisma: Database,
  job: { key: string; time: string; title: string; paused?: boolean },
  now: Date = new Date(),
): Promise<number> {
  const users = await runAsSystem(() =>
    prisma.user.findMany({
      where: { blockedAt: null, scheduledFires: { none: { source: "core", key: job.key } } },
      select: { id: true, timezone: true },
    }),
  );
  for (const user of users) {
    await schedule(prisma, {
      userId: user.id,
      source: "core",
      key: job.key,
      at: nextLocalTime(job.time, user.timezone, now),
      timeZone: user.timezone,
      rrule: "FREQ=DAILY",
      title: job.title,
      pausedOnCreate: job.paused,
    });
  }
  return users.length;
}

/** Same for a repeating row an automation of a module registers, in the zone and language of each user */
export async function ensureUserJob(
  prisma: Database,
  job: {
    source: string;
    key: string;
    /** the row's title in the language of the user it is made for */
    title(language: string): string;
    rrule: string;
    paused: boolean;
    skipHolidays: boolean;
    firstLocal(timeZone: string, now: Date): string;
  },
  now: Date = new Date(),
): Promise<number> {
  const users = await runAsSystem(() =>
    prisma.user.findMany({
      where: {
        blockedAt: null,
        scheduledFires: { none: { source: job.source, key: job.key } },
      },
      select: { id: true, timezone: true, language: true },
    }),
  );
  for (const user of users) {
    await schedule(prisma, {
      userId: user.id,
      source: job.source,
      key: job.key,
      at: job.firstLocal(user.timezone, now),
      timeZone: user.timezone,
      rrule: job.rrule,
      skipHolidays: job.skipHolidays,
      title: job.title(user.language),
      pausedOnCreate: job.paused,
    });
  }
  return users.length;
}
