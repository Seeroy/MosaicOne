import { localeStrings } from "@mosaic/sdk/frontend";
import en from "../../locales/en.json";
import ru from "../../locales/ru.json";

export type Strings = typeof ru;

export const strings = localeStrings<Strings>(ru, en);

/** `2026-12-31` as a short label: today and tomorrow in words, the rest as a date */
export function dueLabel(day: string, today: string, tomorrow: string, t: Strings): string {
  if (day === today) return t.today;
  if (day === tomorrow) return t.tomorrow;
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(document.documentElement.lang || "ru", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function priorityName(priority: number, t: Strings): string {
  if (priority === 1) return t.priority1;
  if (priority === 2) return t.priority2;
  return priority === 3 ? t.priority3 : t.priority0;
}
