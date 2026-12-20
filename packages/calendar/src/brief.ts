import type { Database } from "@mosaic/core";
import { addDays, type BriefRequest, type BriefSection } from "@mosaic/sdk";
import type { AgendaEntry } from "./agenda.ts";
import { loadDayEvents } from "./period.ts";

const LINES = 7;

const WORDS = {
  ru: {
    today: "События сегодня",
    tomorrow: "События завтра",
    allDay: "Весь день:",
    more: (n: number) => `...и ещё ${n}`,
  },
  en: {
    today: "Events today",
    tomorrow: "Events tomorrow",
    allDay: "All day:",
    more: (n: number) => `...and ${n} more`,
  },
} as const;

function lineOf({ start, end, title, location }: AgendaEntry, allDay: string): string {
  const when = start === null ? allDay : end === null || end === start ? start : `${start}-${end}`;
  return [`${when} ${title}`, location].filter((part) => part !== "").join(", ");
}

/** Layers are left to the briefs of their modules, so nothing is listed twice */
export async function calendarBrief(
  prisma: Database,
  { edition, date, timeZone, locale }: BriefRequest,
): Promise<BriefSection[]> {
  const words = locale === "en" ? WORDS.en : WORDS.ru;
  const evening = edition === "evening";
  const entries = await loadDayEvents(prisma, timeZone, evening ? addDays(date, 1) : date);
  if (entries.length === 0) return [];
  const lines: string[] = entries.slice(0, LINES).map((entry) => lineOf(entry, words.allDay));
  if (entries.length > LINES) lines.push(words.more(entries.length - LINES));
  return [{ title: evening ? words.tomorrow : words.today, lines }];
}
