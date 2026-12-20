import { type IcsItem, type ModuleCtx, utcToLocal } from "@mosaic/sdk";
import type { ReminderRow, RemindersStore } from "./reminders-store.ts";

const MAX_EXPORTED = 20_000;
const SHOWN_MINUTES = 15;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Wall-clock arithmetic: the zone of the moment does not take part */
const later = (at: string, minutes: number): string =>
  new Date(new Date(`${at}Z`).getTime() + minutes * 60_000).toISOString().slice(0, 16);

/** open ones are events with an alarm since most calendars ignore to-dos, done ones are completed to-dos */
export function remindersExport(ctx: ModuleCtx, store: RemindersStore) {
  /** The first time of a series, which a weekly rule may put later than the day it was written for */
  const firstOf = async (row: ReminderRow, rrule: string): Promise<string> => {
    const from = new Date(`${row.at}Z`).getTime() - 2 * DAY_MS;
    const [first] = await ctx.scheduler.occurrences({
      at: row.at,
      timeZone: row.timeZone,
      rrule,
      from: new Date(from).toISOString(),
      to: new Date(from + 800 * DAY_MS).toISOString(),
    });
    return first === undefined ? row.at : utcToLocal(new Date(first), row.timeZone);
  };

  const itemOf = async (row: ReminderRow): Promise<IcsItem> => {
    const shared = { uid: row.id, title: row.text, timeZone: row.timeZone };
    if (row.doneAt !== null)
      return { type: "todo", ...shared, due: row.at, completedAt: row.doneAt.toISOString() };
    const start = row.rrule === null ? row.at : await firstOf(row, row.rrule);
    return {
      type: "event",
      ...shared,
      start,
      end: later(start, SHOWN_MINUTES),
      ...(row.rrule !== null && { rrule: row.rrule }),
      reminders: [0],
      busy: false,
    };
  };

  return async ({ userId }: { userId: string }): Promise<{ calendar: IcsItem[] }> => ({
    calendar: await Promise.all((await store.list(userId, MAX_EXPORTED)).map(itemOf)),
  });
}
