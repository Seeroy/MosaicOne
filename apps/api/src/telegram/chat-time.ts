import { toLocale } from "@mosaic/i18n";
import { utcToLocal } from "@mosaic/scheduler";
import type { OwnerSettings } from "../auth/owner-settings.ts";

const TOMORROW_AT = "09:00";

export const formatDay = (at: Date, owner: OwnerSettings): string =>
  new Intl.DateTimeFormat(toLocale(owner.language), {
    timeZone: owner.timezone,
    day: "numeric",
    month: "long",
  }).format(at);

/** Local wall clock of tomorrow at nine, as `YYYY-MM-DDTHH:mm` */
export function tomorrowMorning(now: Date, timeZone: string): string {
  const next = new Date(`${utcToLocal(now, timeZone).slice(0, 10)}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return `${next.toISOString().slice(0, 10)}T${TOMORROW_AT}`;
}

export function formatUntil(at: Date, now: Date, owner: OwnerSettings): string {
  const sameDay =
    utcToLocal(at, owner.timezone).slice(0, 10) === utcToLocal(now, owner.timezone).slice(0, 10);
  return new Intl.DateTimeFormat(toLocale(owner.language), {
    timeZone: owner.timezone,
    hour: "2-digit",
    minute: "2-digit",
    ...(!sameDay && { day: "numeric", month: "short" }),
  }).format(at);
}
