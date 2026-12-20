import { DEFAULT_LOCALE, isLocale } from "@mosaic/i18n";
import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { isTimeZone, LOCALE_COOKIE, TIME_ZONE_COOKIE } from "./locale.ts";

// Russian is the default, LocaleSync keeps the cookies equal to the profile
export default getRequestConfig(async () => {
  const kept = await cookies();
  const chosen = kept.get(LOCALE_COOKIE)?.value;
  const zone = kept.get(TIME_ZONE_COOKIE)?.value;
  const locale = isLocale(chosen) ? chosen : DEFAULT_LOCALE;
  return {
    locale,
    // without it dates are drawn in the zone of the server, which is UTC in the image
    ...(isTimeZone(zone) && { timeZone: zone }),
    messages: (await import(`@mosaic/i18n/messages/${locale}.json`)).default,
  };
});
