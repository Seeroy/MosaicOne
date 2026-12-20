import type { Locale } from "@mosaic/i18n";
import { type Api, InlineKeyboard } from "grammy";
import { marked } from "./marks.ts";
import { botTexts, format } from "./texts.ts";
import { ChatTransport } from "./transport.ts";

/** `ol:<y|n>:<token>`: answer past a spending limit, or not */
export const OVER_LIMIT_CALLBACK = /^ol:([yn]):([A-Za-z0-9_-]{16})$/;

/** The question every request gets once a spending limit is used up */
export async function askOverLimit(
  api: Api,
  chatId: number,
  locale: Locale,
  ask: { token: string; costRub: number | null },
): Promise<void> {
  const texts = botTexts(locale).overLimit;
  const cost = ask.costRub?.toLocaleString(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  await new ChatTransport(api, chatId).send(
    marked("question", cost === undefined ? texts.askUnknown : format(texts.ask, { cost })),
    new InlineKeyboard().text(texts.yes, `ol:y:${ask.token}`).text(texts.no, `ol:n:${ask.token}`),
  );
}
