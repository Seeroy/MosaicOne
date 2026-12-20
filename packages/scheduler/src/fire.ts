import { type Database, hiddenModules, runAsSystem, type Transaction } from "@mosaic/core";
import { Prisma } from "@mosaic/db";
import { nextOccurrence } from "@mosaic/sdk";
import { BATCH } from "./batch.ts";
import { fallsOnDayOff, nextRun } from "./holidays.ts";

/** A fire older than this is not delivered one by one: the owner gets a single "you missed N" instead */
export const LATE_LIMIT_MS = 12 * 60 * 60 * 1000;
/** Below this a delay is noise, not worth a "late by" note */
const LATE_NOTE_MS = 2 * 60 * 1000;
const DIGEST_LINES = 10;

const TEXTS = {
  ru: {
    late: (minutes: number): string => `опоздало на ${minutes} мин`,
    missed: (count: number): string => `Пропущено напоминаний: ${count}`,
  },
  en: {
    late: (minutes: number): string => `late by ${minutes} min`,
    missed: (count: number): string => `Missed reminders: ${count}`,
  },
} as const;

// the rows a package put on the clock: its reminders, its automations and the single runs it asked for
const MODULE_SOURCE = /^(?:mod|run|automation):([a-z][a-z0-9-]*)$/;

/** the package a schedule row belongs to, null for a row of the core */
export const moduleOfSource = (source: string): string | null =>
  MODULE_SOURCE.exec(source)?.[1] ?? null;

/** Rows of a package that does nothing for their user, which therefore pass in silence */
async function silenced(prisma: Database, due: readonly DueRow[]): Promise<ReadonlySet<string>> {
  const rows = due.flatMap((row) => {
    const slug = moduleOfSource(row.source);
    return slug === null ? [] : [{ row, slug }];
  });
  const hidden = new Map<string, ReadonlySet<string>>();
  for (const userId of new Set(rows.map(({ row }) => row.user_id)))
    hidden.set(userId, await hiddenModules(prisma, userId));
  return new Set(
    rows.flatMap(({ row, slug }) => (hidden.get(row.user_id)?.has(slug) ? [row.id] : [])),
  );
}

const textsFor = (language: string) => (language === "en" ? TEXTS.en : TEXTS.ru);

/** What a core job says when it fires; null means there is nothing to tell today, so no notification is made */
export type JobResult = JobContent | null;

interface JobContent {
  title: string;
  body: string;
  /** buttons under the notification, as `Notification.actions` stores them */
  actions?: Prisma.InputJsonValue | undefined;
  /** the id of the notification, for a job that goes on to rewrite it */
  id?: string | undefined;
  /** what the notification points at, when it is not what the row says */
  ref?: Prisma.InputJsonValue | undefined;
  /** keeps it from Telegram until then, while that rewrite is under way */
  deliverAfter?: Date | undefined;
}

export interface JobContext {
  userId: string;
  now: Date;
  timeZone: string;
  language: string;
}

/** Core jobs build their text at fire time, looked up by the row key; a job that throws keeps the stored text */
export type JobHandler = (context: JobContext) => Promise<JobResult>;

/** What a source that owns its own firing is told when a row of it comes due; it runs in the fire transaction */
export interface SourceFire {
  userId: string;
  key: string;
  /** the instant the row was due */
  fireAt: Date;
  now: Date;
  /** how far past `fireAt` it is now */
  lateMs: number;
  /** the gap to the following occurrence, null for a one-off */
  intervalMs: number | null;
}

/** A source that fires itself (agent jobs), in the same transaction that moves the row on */
export type SourceHandler = (tx: Transaction, fire: SourceFire) => Promise<void>;

interface DueRow {
  id: string;
  user_id: string;
  source: string;
  key: string;
  fire_at: Date;
  time_zone: string;
  rrule: string | null;
  local_start: string | null;
  exdates: string[];
  title: string;
  body: string;
  urgent: boolean;
  skip_holidays: boolean;
  ref: Prisma.JsonValue;
}

interface Reader {
  language: string;
  timezone: string;
}

const repeatOf = (row: DueRow, rrule: string, localStart: string) => ({
  rrule,
  localStart,
  timeZone: row.time_zone,
  exdates: row.exdates,
  skipHolidays: row.skip_holidays,
});

const nextAfter = (row: DueRow, after: Date): Date | null =>
  row.rrule && row.local_start ? nextRun(repeatOf(row, row.rrule, row.local_start), after) : null;

/** The gap the rule itself leaves, so a run of holidays does not widen what counts as late */
const intervalOf = (row: DueRow): number | null => {
  if (!row.rrule || !row.local_start) return null;
  const following = nextOccurrence(
    row.rrule,
    row.local_start,
    row.time_zone,
    row.fire_at,
    row.exdates,
  );
  return following ? following.getTime() - row.fire_at.getTime() : null;
};

const isDayOffRow = (row: DueRow): boolean =>
  row.rrule !== null &&
  fallsOnDayOff(
    { rrule: row.rrule, timeZone: row.time_zone, skipHolidays: row.skip_holidays },
    row.fire_at,
  );

/** how many accounts are fired side by side, so a slow one does not hold up the rest */
const ACCOUNTS_AT_ONCE = 4;

/** One transaction an account over `SKIP LOCKED` rows: nothing fires twice, and one busy account holds up no other */
export async function tick(
  prisma: Database,
  now: Date = new Date(),
  jobs: Readonly<Record<string, JobHandler>> = {},
  sources: Readonly<Record<string, SourceHandler>> = {},
  failed?: (userId: string, error: unknown) => void,
): Promise<number> {
  const accounts = await runAsSystem(
    () => prisma.$queryRaw<Array<{ id: string }>>`
      SELECT user_id AS id FROM scheduled_fire
      WHERE done_at IS NULL AND paused_at IS NULL AND fire_at <= ${now}
        AND user_id NOT IN (SELECT id FROM "user" WHERE blocked_at IS NOT NULL)
      GROUP BY user_id ORDER BY min(fire_at)`,
  );
  let made = 0;
  const errors: unknown[] = [];
  const waiting = accounts.map((account) => account.id);
  const next = async (): Promise<void> => {
    for (let userId = waiting.shift(); userId !== undefined; userId = waiting.shift()) {
      try {
        made += await tickAccount(prisma, userId, now, jobs, sources);
      } catch (error: unknown) {
        if (failed) failed(userId, error);
        else errors.push(error);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(ACCOUNTS_AT_ONCE, waiting.length) }, next));
  if (errors.length > 0) throw errors[0];
  return made;
}

function tickAccount(
  prisma: Database,
  userId: string,
  now: Date,
  jobs: Readonly<Record<string, JobHandler>>,
  sources: Readonly<Record<string, SourceHandler>>,
): Promise<number> {
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      const due = await tx.$queryRaw<DueRow[]>`
        SELECT id, user_id, source, key, fire_at, time_zone, rrule, local_start, exdates, title, body, urgent,
          skip_holidays, ref
        FROM scheduled_fire
        WHERE user_id = ${userId}::uuid AND done_at IS NULL AND paused_at IS NULL AND fire_at <= ${now}
          AND user_id NOT IN (SELECT id FROM "user" WHERE blocked_at IS NOT NULL)
        ORDER BY fire_at
        LIMIT ${BATCH}
        FOR UPDATE SKIP LOCKED`;
      if (due.length === 0) return 0;

      const reader =
        (await tx.user.findUnique({
          where: { id: userId },
          select: { language: true, timezone: true },
        })) ?? undefined;
      const missed: { titles: string[]; urgent: boolean } = { titles: [], urgent: false };
      let made = 0;
      const muted = await silenced(prisma, due);

      for (const row of due) {
        const late = now.getTime() - row.fire_at.getTime();
        const source = sources[row.source];
        if (isDayOffRow(row) || muted.has(row.id)) {
          // a day the calendar learned of late, or a package that is hidden from the user: no word
          await moveOn(tx, row, now, false);
          continue;
        }
        if (source) {
          await source(tx, {
            userId: row.user_id,
            key: row.key,
            fireAt: row.fire_at,
            now,
            lateMs: late,
            intervalMs: intervalOf(row),
          });
        } else if (row.source.startsWith("automation:")) {
          // modules are not loaded yet after a start: the row stays due instead of becoming a plain notice
          continue;
        } else if (row.source.startsWith("run:")) {
          // the module that asked for this run is off: there is nothing to tell the owner
        } else if (late > LATE_LIMIT_MS) {
          missed.titles.push(row.title);
          missed.urgent ||= row.urgent;
        } else if (await notify(tx, row, now, reader, jobs)) {
          made += 1;
        }
        await moveOn(tx, row, now, true);
      }

      if (missed.titles.length > 0) {
        await notifyMissed(tx, userId, missed, reader?.language ?? "ru");
        made += 1;
      }
      return made;
    }),
  );
}

/** False when a core job had nothing to say */
async function notify(
  tx: Transaction,
  row: DueRow,
  now: Date,
  reader: Reader | undefined,
  jobs: Readonly<Record<string, JobHandler>>,
): Promise<boolean> {
  const content = await contentOf(row, now, reader, jobs);
  if (content === null) return false;
  const late = now.getTime() - row.fire_at.getTime();
  const note =
    late > LATE_NOTE_MS ? textsFor(reader?.language ?? "ru").late(Math.round(late / 60_000)) : "";
  await tx.notification.create({
    data: {
      ...(content.id !== undefined && { id: content.id }),
      ...(content.actions !== undefined && { actions: content.actions }),
      ...(content.deliverAfter && { deliverAfter: content.deliverAfter }),
      userId: row.user_id,
      source: row.source,
      urgent: row.urgent,
      title: content.title,
      body: [content.body, note].filter((part) => part !== "").join("\n"),
      ref: content.ref ?? row.ref ?? Prisma.DbNull,
    },
  });
  return true;
}

// a repeat moves to its next day after now, so missed days are not fired one by one afterwards
async function moveOn(tx: Transaction, row: DueRow, now: Date, fired: boolean): Promise<void> {
  const next = nextAfter(row, now);
  await tx.scheduledFire.update({
    where: { id: row.id },
    data: {
      ...(next ? { fireAt: next } : { doneAt: now }),
      claimedAt: now,
      ...(fired && { lastFiredAt: now }),
    },
  });
}

async function notifyMissed(
  tx: Transaction,
  userId: string,
  { titles, urgent }: { titles: readonly string[]; urgent: boolean },
  language: string,
): Promise<void> {
  const shown = titles.slice(0, DIGEST_LINES).map((title) => `• ${title}`);
  if (titles.length > DIGEST_LINES) shown.push(`... +${titles.length - DIGEST_LINES}`);
  await tx.notification.create({
    data: {
      userId,
      source: "core",
      urgent,
      title: textsFor(language).missed(titles.length),
      body: shown.join("\n"),
    },
  });
}

async function contentOf(
  row: DueRow,
  now: Date,
  reader: Reader | undefined,
  jobs: Readonly<Record<string, JobHandler>>,
): Promise<JobResult> {
  const stored = { title: row.title, body: row.body };
  const job = row.source === "core" ? jobs[row.key] : undefined;
  if (!job) return stored;
  try {
    return await job({
      userId: row.user_id,
      now,
      timeZone: reader?.timezone ?? row.time_zone,
      language: reader?.language ?? "ru",
    });
  } catch {
    return stored;
  }
}
