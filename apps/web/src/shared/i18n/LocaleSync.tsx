"use client";

import { getProfileOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTimeZone } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isTimeZone, localeCookie, timeZoneCookie } from "./locale.ts";

/** The server re-renders in the language and the time zone of the profile, without a reload */
export function LocaleSync() {
  const profile = useQuery(getProfileOptions());
  const locale = useLocale();
  const router = useRouter();
  const wanted = profile.data?.language;
  const zone = useTimeZone();
  const wantedZone = profile.data?.timezone;

  useEffect(() => {
    if (!wanted || wanted === locale) return;
    document.cookie = localeCookie(wanted);
    document.documentElement.lang = wanted;
    router.refresh();
  }, [wanted, locale, router]);

  useEffect(() => {
    if (!isTimeZone(wantedZone) || wantedZone === zone) return;
    document.cookie = timeZoneCookie(wantedZone);
    router.refresh();
  }, [wantedZone, zone, router]);

  return null;
}
