import {
  type EntityRef,
  type ModuleCtx,
  ModuleError,
  refType,
  type ScheduleState,
  utcToLocal,
} from "@mosaic/sdk";
import type { ReminderRow, RemindersStore } from "./reminders-store.ts";
import { type RepeatInput, toRule } from "./schemas.ts";

export const MODULE_ID = "mosaic.reminders";

/** What a reminder is called when another thing points at it */
export const selfRef = (id: string): EntityRef => ({ module: MODULE_ID, entity: "reminder", id });

const seriesKey = (id: string): string => `reminder:${id}`;
const snoozeKey = (id: string): string => `reminder:${id}:snooze`;

export class NotFound extends ModuleError {
  constructor() {
    super("REMINDER_NOT_FOUND", {}, "Reminder not found: look it up with reminders.list");
  }
}

export class Repeating extends ModuleError {
  constructor() {
    super(
      "REMINDER_REPEATS",
      {},
      "A repeating reminder moves on by itself: reschedule or cancel it instead",
    );
  }
}

export interface NewReminder {
  text: string;
  at: string;
  timeZone: string;
  repeat?: RepeatInput | undefined;
  ref?: EntityRef | undefined;
  automatic?: boolean | undefined;
}

export interface TimeChange {
  text?: string | undefined;
  at?: string | undefined;
  timeZone?: string | undefined;
  repeat?: RepeatInput | null | undefined;
}

const earliest = (...moments: Array<string | null | undefined>): string | null =>
  moments.filter((moment) => typeof moment === "string").toSorted()[0] ?? null;
const latest = (...moments: Array<string | null | undefined>): string | null =>
  moments
    .filter((moment) => typeof moment === "string")
    .toSorted()
    .at(-1) ?? null;

/** Every change of a reminder: the row of the module and its schedules in the core move together */
export function createReminders(ctx: ModuleCtx, store: RemindersStore) {
  const schedule = (userId: string, row: ReminderRow, key: string, at: string, rrule?: string) => {
    // a notification leads to the thing it is about, and to the reminder itself when there is none
    const about = row.ref ?? selfRef(row.id);
    return ctx.scheduler.at({
      userId,
      key,
      at,
      timeZone: row.timeZone,
      rrule,
      title: row.text,
      // the owner named the time, so quiet hours and focus do not hold it
      urgent: true,
      ref: { type: refType(about.module, about.entity), id: about.id },
    });
  };

  /** Puts the reminder on the core's schedule; moves it when it is already there */
  const arm = (userId: string, row: ReminderRow): Promise<string> =>
    schedule(userId, row, seriesKey(row.id), row.at, row.rrule ?? undefined);

  const must = async (userId: string, id: string): Promise<ReminderRow> => {
    const row = await store.get(userId, id);
    if (!row) throw new NotFound();
    return row;
  };

  const change = async (
    userId: string,
    id: string,
    changes: Parameters<RemindersStore["update"]>[2],
  ): Promise<ReminderRow> => {
    const row = await store.update(userId, id, changes);
    if (!row) throw new NotFound();
    return row;
  };

  const make = async (
    userId: string,
    input: NewReminder,
  ): Promise<{ row: ReminderRow; fireAt: string }> => {
    const row = await store.create(userId, {
      text: input.text,
      at: input.at,
      timeZone: input.timeZone,
      rrule: input.repeat ? toRule(input.repeat) : null,
      ref: input.ref ?? null,
      automatic: input.automatic ?? false,
    });
    try {
      return { row, fireAt: await arm(userId, row) };
    } catch (error: unknown) {
      // a row and its schedule stand or fall together: a schedule the core refused leaves no row behind
      await store.remove(userId, row.id);
      throw error;
    }
  };

  /** A new time or repeat re-arms a reminder even after it fired or was done; new words alone revive nothing */
  const edit = async (userId: string, id: string, input: TimeChange): Promise<ReminderRow> => {
    await must(userId, id);
    const retimed = input.at !== undefined || input.repeat !== undefined;
    if (retimed) await ctx.scheduler.cancel(userId, snoozeKey(id));
    const row = await change(userId, id, {
      text: input.text,
      at: input.at,
      timeZone: input.timeZone,
      ...(input.repeat !== undefined && {
        rrule: input.repeat === null ? null : toRule(input.repeat),
      }),
      ...(retimed && { previousAt: null, doneAt: null, snoozedUntil: null }),
    });
    if (retimed) {
      await arm(userId, row);
      return row;
    }
    const states = await ctx.scheduler.status(userId, [seriesKey(id), snoozeKey(id)]);
    if (states[seriesKey(id)]?.done === false) await arm(userId, row);
    if (states[snoozeKey(id)]?.done === false && row.snoozedUntil !== null)
      await schedule(userId, row, snoozeKey(id), row.snoozedUntil);
    return row;
  };

  /** A one-off moves; a repeating reminder keeps its times and gets one more fire */
  const snooze = async (userId: string, id: string, minutes: number): Promise<string> => {
    const row = await must(userId, id);
    const at = utcToLocal(new Date(Date.now() + minutes * 60_000), row.timeZone);
    if (row.rrule !== null) {
      const put = await change(userId, id, { snoozedUntil: at });
      return schedule(userId, put, snoozeKey(id), at);
    }
    return arm(userId, await change(userId, id, { at, previousAt: row.at, doneAt: null }));
  };

  const unsnooze = async (userId: string, id: string): Promise<boolean> => {
    const row = await store.get(userId, id);
    if (!row) return false;
    if (row.rrule !== null) {
      if (row.snoozedUntil === null) return false;
      await ctx.scheduler.cancel(userId, snoozeKey(id));
      await change(userId, id, { snoozedUntil: null });
      return true;
    }
    if (row.previousAt === null) return false;
    await arm(userId, await change(userId, id, { at: row.previousAt, previousAt: null }));
    return true;
  };

  const done = async (userId: string, id: string): Promise<void> => {
    const row = await must(userId, id);
    if (row.rrule !== null) throw new Repeating();
    await ctx.scheduler.cancel(userId, seriesKey(id));
    await change(userId, id, { doneAt: new Date() });
  };

  const reopen = async (userId: string, id: string): Promise<boolean> => {
    const row = await store.get(userId, id);
    if (!row || row.doneAt === null) return false;
    const open = await change(userId, id, { doneAt: null });
    // a time that has passed stays passed: arming it would fire the reminder at once
    if (open.at > utcToLocal(new Date(), open.timeZone)) await arm(userId, open);
    return true;
  };

  const drop = async (userId: string, id: string): Promise<boolean> => {
    await ctx.scheduler.cancel(userId, seriesKey(id));
    await ctx.scheduler.cancel(userId, snoozeKey(id));
    return store.remove(userId, id);
  };

  const view = async (row: ReminderRow, states: Readonly<Record<string, ScheduleState>>) => {
    const series = states[seriesKey(row.id)];
    const extra = states[snoozeKey(row.id)];
    const waiting = extra !== undefined && !extra.done;
    return {
      id: row.id,
      text: row.text,
      at: row.at,
      timeZone: row.timeZone,
      repeats: row.rrule !== null,
      fireAt:
        earliest(series?.done === false ? series.fireAt : null, waiting ? extra.fireAt : null) ??
        series?.fireAt ??
        null,
      // a repeat is always upcoming; a one-off is past once it has fired or was done
      past: row.doneAt !== null || ((series === undefined || series.done) && !waiting),
      done: row.doneAt !== null,
      snoozedUntil: waiting ? row.snoozedUntil : null,
      lastFiredAt: latest(series?.lastFiredAt, extra?.lastFiredAt),
      ref: row.ref,
      automatic: row.automatic,
      link: row.ref ? await ctx.modules.link(row.ref) : null,
    };
  };

  /** the rows as screens and tools see them, with what their schedules in the core say */
  const views = async (userId: string, rows: readonly ReminderRow[]) => {
    // the core answers for at most 200 keys at once
    const keys = rows.flatMap((row) =>
      row.rrule === null ? [seriesKey(row.id)] : [seriesKey(row.id), snoozeKey(row.id)],
    );
    const states: Record<string, ScheduleState> = {};
    for (let from = 0; from < keys.length; from += 200)
      Object.assign(states, await ctx.scheduler.status(userId, keys.slice(from, from + 200)));
    return Promise.all(rows.map((row) => view(row, states)));
  };

  const listAll = async (userId: string) => views(userId, await store.list(userId));

  return { make, edit, snooze, unsnooze, done, reopen, drop, must, listAll, views };
}

export type Reminders = ReturnType<typeof createReminders>;
