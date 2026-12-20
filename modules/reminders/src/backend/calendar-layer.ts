import {
  type CalendarLayer,
  type CalendarLayerItem,
  type ModuleCtx,
  refType,
  utcToLocal,
} from "@mosaic/sdk";
import type { ReminderRow, RemindersStore } from "./reminders-store.ts";
import { MODULE_ID, type Reminders, Repeating, selfRef } from "./service.ts";

/** Reminders on the calendar of the platform (ADR-0019): every time one falls on within the period */
export function remindersLayer(
  ctx: ModuleCtx,
  store: RemindersStore,
  reminders: Reminders,
): CalendarLayer {
  const itemsOf = async (
    row: ReminderRow,
    range: { from: string; to: string; timeZone: string },
  ): Promise<CalendarLayerItem[]> => {
    const fallsOn = (at: string, rrule: string | null): Promise<string[]> =>
      ctx.scheduler.occurrences({
        at,
        timeZone: row.timeZone,
        ...(rrule !== null && { rrule }),
        from: range.from,
        to: range.to,
      });
    const usual = row.doneAt === null ? row.rrule : null;
    const moments = await fallsOn(row.at, usual);
    if (row.snoozedUntil !== null) moments.push(...(await fallsOn(row.snoozedUntil, null)));
    const about = selfRef(row.id);
    return moments.map((instant) => {
      // a point in time: the grid gives it its usual length
      const start = utcToLocal(new Date(instant), range.timeZone);
      return {
        id: row.id,
        title: row.text,
        start,
        end: start,
        allDay: false,
        ...(row.doneAt !== null && { done: true }),
        // dragging one time of a series would silently move all of them, and a done one is history
        ...((row.rrule !== null || row.doneAt !== null) && { movable: false }),
        ref: { type: refType(MODULE_ID, about.entity), id: about.id },
      };
    });
  };

  return {
    id: "reminders",
    title: { ru: "Напоминания", en: "Reminders" },
    async load(range) {
      const rows = await store.list(range.userId);
      return (await Promise.all(rows.map((row) => itemsOf(row, range)))).flat();
    },
    async move({ userId, itemId, start, allDay, timeZone }) {
      const row = await reminders.must(userId, itemId);
      if (row.rrule !== null) throw new Repeating();
      // a drop on a whole day keeps the hour the reminder had
      const at = allDay ? `${start.slice(0, 10)}T${row.at.slice(11)}` : start;
      await reminders.edit(userId, itemId, { at, timeZone });
    },
  };
}
