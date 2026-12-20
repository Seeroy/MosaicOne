import {
  DEFAULT_LOCALE,
  ErrorMessageSchema,
  type ErrorMessage,
  format,
  type Locale,
  type Messages,
} from "@mosaic/i18n";
import en from "@mosaic/i18n/messages/en.json";
import ru from "@mosaic/i18n/messages/ru.json";

const BY_LOCALE: Record<Locale, Messages["bot"]> = { ru: ru.bot, en: en.bot };
const ERRORS: Record<Locale, ReadonlyMap<string, unknown>> = {
  ru: new Map(Object.entries(ru.errors)),
  en: new Map(Object.entries(en.errors)),
};

export const botTexts = (locale: Locale = DEFAULT_LOCALE): Messages["bot"] => BY_LOCALE[locale];

/** The catalog entry of an error code (what happened, why, what to do), null for a code with no translation */
export function errorTexts(locale: Locale, code: string): ErrorMessage | null {
  const parsed = ErrorMessageSchema.safeParse(ERRORS[locale].get(code));
  return parsed.success ? parsed.data : null;
}

/** Telegram parse_mode HTML: user-controlled text (user agent, address) must not inject markup */
export const escapeHtml = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

export { format };
