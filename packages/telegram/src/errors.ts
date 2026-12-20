import type { ErrorMessage, Locale } from "@mosaic/i18n";
import type { InlineKeyboard } from "grammy";
import { type ResolvedLinks, screenButton } from "./links.ts";
import { marked } from "./marks.ts";
import { botTexts, errorTexts, format } from "./texts.ts";

type Params = Readonly<Record<string, string | number | boolean>>;

/** the words a module declared for a code of its own, `mod.<slug>.<CODE>`, which the catalog does not know */
export interface ModuleErrorWords {
  params: Params;
  texts: Readonly<Record<Locale, ErrorMessage>>;
}

// words of a module go into markdown: a bracket must not turn them into a link of its choosing
const unlinked = (text: string): string => text.replaceAll("[", "(").replaceAll("]", ")");

function moduleEntry(locale: Locale, words: ModuleErrorWords): ErrorMessage {
  const entry = words.texts[locale];
  return {
    title: unlinked(entry.title),
    explanation: unlinked(entry.explanation),
    action: unlinked(entry.action),
  };
}

const unlinkedParams = (params: Params): Params =>
  Object.fromEntries(
    Object.entries(params).map(([name, value]) => [
      name,
      typeof value === "string" ? unlinked(value) : value,
    ]),
  );

/** unknown codes read as internal error but are named so they can be looked up (AGENTS.md rule 17) */
export function errorMarkdown(
  locale: Locale,
  code: string,
  given: Params = {},
  words?: ModuleErrorWords,
): string {
  const known = words ? moduleEntry(locale, words) : errorTexts(locale, code);
  const params = words ? unlinkedParams(words.params) : given;
  const entry = known ?? errorTexts(locale, "INTERNAL");
  const texts = botTexts(locale).errorCard;
  const codeLine = `_${format(texts.code, { code: `\`${code}\`` })}_`;
  if (entry === null) return codeLine;
  return [
    marked("failed", `**${format(entry.title, params)}**`),
    format(entry.explanation, params),
    `**${texts.action}:** ${format(entry.action, params)}`,
    ...(known === null ? [codeLine] : []),
  ].join("\n\n");
}

// the rest of `AI_` is cured by another model
const PROVIDER_ERRORS: ReadonlySet<string> = new Set([
  "AI_PROVIDER_AUTH",
  "AI_PROVIDER_QUOTA",
  "AI_PROVIDER_KIND_UNAVAILABLE",
  "AI_KEY_REQUIRED_FOR_ADDRESS",
  "AI_ENDPOINT_REJECTED",
]);

/** The screen where the action of an error is done, null when there is nothing to open */
function errorScreen(code: string): string | null {
  if (code === "AI_DISABLED") return "/settings/ai";
  if (PROVIDER_ERRORS.has(code)) return "/settings/providers";
  if (code.startsWith("AI_") || code.startsWith("VOICE_")) return "/settings/models";
  if (code === "CAPTURE_UNAVAILABLE") return "/settings/modules";
  return null;
}

/** Adds the action of the error as a button, when it is a screen and there is an address to open it at */
export function errorButton(
  keyboard: InlineKeyboard,
  locale: Locale,
  code: string,
  links: ResolvedLinks,
): boolean {
  const path = errorScreen(code);
  return path !== null && screenButton(keyboard, botTexts(locale).errorCard.open, path, links);
}

/** Telegram cuts the text of a callback alert at 200 characters, so only what happened and what to do */
export function errorAlert(
  locale: Locale,
  code: string,
  given: Params = {},
  words?: ModuleErrorWords,
): string {
  const entry = words
    ? words.texts[locale]
    : (errorTexts(locale, code) ?? errorTexts(locale, "INTERNAL"));
  const params = words ? words.params : given;
  if (entry === null) return code;
  const text = `${format(entry.title, params)}. ${format(entry.action, params)}`;
  return text.length <= 200 ? text : `${text.slice(0, 197)}...`;
}
