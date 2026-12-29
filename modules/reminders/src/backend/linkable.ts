import { type LinkableKind, uuidsOf } from "@mosaic/sdk";
import type { ReminderRow, RemindersStore } from "./reminders-store.ts";
import type { Reminders } from "./service.ts";

const momentOf = (iso: string, locale: string, timeZone: string): string =>
  new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(iso));

/** Reminders the owner may link to anything, the open ones first */
export function linkableReminders(reminders: Reminders, store: RemindersStore): LinkableKind {
  const records = async (
    userId: string,
    rows: readonly ReminderRow[],
    locale: string,
    timeZone: string,
  ) =>
    (await reminders.views(userId, rows)).map((item) => ({
      id: item.id,
      title: item.text,
      // a long reminder is cut in the title
      text: item.text,
      ...(item.fireAt !== null && { subtitle: momentOf(item.fireAt, locale, timeZone) }),
      muted: item.past,
    }));
  return {
    entity: "reminder",
    title: { ru: "Напоминание", en: "Reminder" },
    icon: "bell",
    resolve: async ({ userId, ids, locale, timeZone }) =>
      records(userId, await store.byIds(userId, uuidsOf(ids)), locale, timeZone),
    search: async ({ userId, query, limit, locale, timeZone }) =>
      records(userId, await store.matching(userId, query, limit), locale, timeZone),
  };
}
