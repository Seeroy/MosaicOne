import type { Rule } from "@mosaic/sdk";

const WEEKDAYS = {
  ru: ["воскресенье", "понедельник", "вторник", "среду", "четверг", "пятницу", "субботу"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
} as const;

const EVERY = {
  ru: {
    DAILY: ["каждый день", "каждые {n} дн."],
    WEEKLY: ["каждую неделю", "каждые {n} нед."],
    MONTHLY: ["каждый месяц", "каждые {n} мес."],
    YEARLY: ["каждый год", "каждые {n} г."],
  },
  en: {
    DAILY: ["every day", "every {n} days"],
    WEEKLY: ["every week", "every {n} weeks"],
    MONTHLY: ["every month", "every {n} months"],
    YEARLY: ["every year", "every {n} years"],
  },
} as const satisfies Record<string, Record<Rule["freq"], readonly [string, string]>>;

/** How often a rule repeats and on which weekdays, for the cards of jobs and the calendar */
export function repeatWords(rule: Rule, language: string): string {
  const code = language === "en" ? "en" : "ru";
  const [one, many] = EVERY[code][rule.freq];
  const base = rule.interval === 1 ? one : many.replace("{n}", String(rule.interval));
  const days = rule.byDay.map((day) => WEEKDAYS[code][day]).join(", ");
  return days ? `${base}: ${days}` : base;
}
