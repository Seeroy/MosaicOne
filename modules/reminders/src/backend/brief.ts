import { addDays, type BriefProvider, utcToLocal } from "@mosaic/sdk";
import type { Reminders } from "./service.ts";

const LINES = 7;

const WORDS = {
  ru: {
    today: "Напоминания сегодня",
    unmarked: "Напоминания: не отмечены",
    tomorrow: "Напоминания завтра",
    more: (n: number) => `...и ещё ${n}`,
  },
  en: {
    today: "Reminders today",
    unmarked: "Reminders: not marked done",
    tomorrow: "Reminders tomorrow",
    more: (n: number) => `...and ${n} more`,
  },
} as const;

/** The morning lists the day ahead; the evening what fired and was not marked, and what tomorrow brings */
export function remindersBrief(reminders: Reminders): BriefProvider {
  return async ({ userId, edition, date, timeZone, locale }) => {
    const words = locale === "en" ? WORDS.en : WORDS.ru;
    const timed = (await reminders.listAll(userId))
      .flatMap((item) =>
        item.fireAt === null ? [] : [{ item, local: utcToLocal(new Date(item.fireAt), timeZone) }],
      )
      .toSorted((a, b) => a.local.localeCompare(b.local));
    const section = (title: string, found: typeof timed) => {
      const lines: string[] = found
        .slice(0, LINES)
        .map(({ item, local }) => `${local.slice(11, 16)} ${item.text}`);
      if (found.length > LINES) lines.push(words.more(found.length - LINES));
      return { title, lines };
    };
    const on = (day: string) => timed.filter(({ local }) => local.startsWith(day));
    if (edition === "morning")
      return [
        section(
          words.today,
          on(date).filter(({ item }) => !item.past),
        ),
      ];
    return [
      section(
        words.unmarked,
        on(date).filter(({ item }) => item.past && !item.done),
      ),
      section(
        words.tomorrow,
        on(addDays(date, 1)).filter(({ item }) => !item.past),
      ),
    ];
  };
}
