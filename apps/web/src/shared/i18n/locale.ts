/** Cached in the browser, the profile on the server is the source of truth */
export const LOCALE_COOKIE = "mosaic.locale";

export const localeCookie = (locale: string): string =>
  `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;

export const TIME_ZONE_COOKIE = "mosaic.timezone";

export const timeZoneCookie = (zone: string): string =>
  `${TIME_ZONE_COOKIE}=${encodeURIComponent(zone)}; Path=/; Max-Age=31536000; SameSite=Lax`;

export function isTimeZone(value: string | undefined): value is string {
  if (!value) return false;
  try {
    // an unknown zone throws
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone !== "";
  } catch {
    return false;
  }
}
