"use client";

import { useLocale } from "next-intl";

/** a name a module gives in both languages, in the one of the screen */
export function useLocalized(): (text: { ru: string; en: string }) => string {
  const locale = useLocale();
  return (text) => (locale === "en" ? text.en : text.ru);
}
