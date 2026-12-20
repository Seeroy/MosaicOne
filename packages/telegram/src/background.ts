import type { Locale } from "@mosaic/i18n";
import { type Api, type Composer, type Context, GrammyError, InlineKeyboard } from "grammy";
import { type BotLinks, type ResolvedLinks, resolveLinks, screenButton } from "./links.ts";
import { marked } from "./marks.ts";
import type { BackgroundAction, BackgroundCard, BackgroundPort } from "./ports/background.ts";
import { botTexts, escapeHtml } from "./texts.ts";
import { isNotModified } from "./transport.ts";

/** `bg:<code>:<task id>` stays well under the 64 bytes of callback_data */
const CODES = { pause: "p", resume: "r", stop: "s" } as const satisfies Record<
  BackgroundAction,
  string
>;
const ACTION_OF: Record<string, BackgroundAction> = { p: "pause", r: "resume", s: "stop" };

const BACKGROUND_CALLBACK = /^bg:([prs]):([0-9a-f-]{36})$/;

function render(card: BackgroundCard, locale: Locale, links: ResolvedLinks) {
  const texts = botTexts(locale);
  const keyboard = new InlineKeyboard();
  for (const action of card.buttons)
    keyboard.text(texts.background[action], `bg:${CODES[action]}:${card.taskId}`);
  keyboard.row();
  screenButton(keyboard, texts.openItem, card.path, links);
  const text = [`<b>${escapeHtml(marked("notification", card.title))}</b>`, escapeHtml(card.body)]
    .filter(Boolean)
    .join("\n");
  const rows = keyboard.inline_keyboard.filter((row) => row.length > 0);
  return { text, extra: { parse_mode: "HTML" as const, reply_markup: new InlineKeyboard(rows) } };
}

/** The one message that shows a background task: edited in place, said anew only when it is gone */
export async function showBackground(
  api: Api,
  chatId: number,
  card: BackgroundCard,
  messageId: number | null,
  locale: Locale,
  links: BotLinks,
): Promise<number> {
  const { text, extra } = render(card, locale, await resolveLinks(links));
  if (messageId !== null) {
    try {
      await api.editMessageText(chatId, messageId, text, extra);
      return messageId;
    } catch (error: unknown) {
      if (isNotModified(error)) return messageId;
      if (!(error instanceof GrammyError && error.error_code === 400)) throw error;
    }
  }
  return (await api.sendMessage(chatId, text, extra)).message_id;
}

export function registerBackground(
  composer: Composer<Context>,
  port: BackgroundPort,
  locale: Locale,
  links: BotLinks,
): void {
  const texts = botTexts(locale);
  composer.callbackQuery(BACKGROUND_CALLBACK, async (ctx) => {
    const [, code, taskId] = ctx.match;
    const action = code === undefined ? undefined : ACTION_OF[code];
    if (!action || !taskId) return;
    // the owner is the verified sender; the task id is only a pointer the api checks against them
    const card = await port.control(BigInt(ctx.from.id), taskId, action);
    await ctx.answerCallbackQuery(card ? {} : { text: texts.background.gone });
    const message = ctx.callbackQuery.message;
    if (card && message)
      await showBackground(ctx.api, message.chat.id, card, message.message_id, locale, links);
  });
}
