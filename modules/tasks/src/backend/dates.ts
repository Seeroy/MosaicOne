/** "4 Dec" in the owner's language; the day has no zone, so none is applied */
export function shortDay(day: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en" : "ru", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}
