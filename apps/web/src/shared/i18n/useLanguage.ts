"use client";

import { type Locale, toLocale } from "@mosaic/i18n";
import { useLocale } from "next-intl";

/** The language of the page as a key of the `{ ru, en }` texts the api sends */
export function useLanguage(): Locale {
  return toLocale(useLocale());
}
