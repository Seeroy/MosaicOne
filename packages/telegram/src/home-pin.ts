import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import type { InlineKeyboardButton } from "grammy/types";
import { errorAlert } from "./errors.ts";
import type { ChatPort } from "./ports/chat.ts";
import type { HomePin } from "./ports/chat-events.ts";
import type { botTexts } from "./texts.ts";
import { isNotModified } from "./transport.ts";

const UUID = "[0-9a-f-]{36}";
const PIN_CALLBACK = new RegExp(`^hp:(${UUID})$`);
const UNPIN_CALLBACK = new RegExp(`^hu:(${UUID}):([01])([01])([01])$`);

type Texts = ReturnType<typeof botTexts>;

/** Under a view the chat showed; the data names the call, the owner comes from the update */
export const pinButton = (texts: Texts, sourceId: string): InlineKeyboardButton => ({
  text: texts.view.pin,
  callback_data: `hp:${sourceId}`,
});

const flag = (value: boolean): string => (value ? "1" : "0");

// the press carries what it added, so that taking it back leaves the rest of the screen alone
const unpinButton = (texts: Texts, pin: HomePin): InlineKeyboardButton => ({
  text: texts.view.unpin,
  callback_data: `hu:${pin.widgetId.replace(/^own\./, "")}:${flag(pin.created)}${flag(pin.wide)}${flag(pin.phone)}`,
});

/** Puts another button where the pressed one was and keeps the rest of the keyboard */
async function swap(ctx: Context, next: InlineKeyboardButton): Promise<void> {
  const query = ctx.callbackQuery;
  const rows = query?.message?.reply_markup?.inline_keyboard ?? [];
  const keyboard = rows.map((row) =>
    row.map((button) =>
      "callback_data" in button && button.callback_data === query?.data ? next : button,
    ),
  );
  try {
    await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard(keyboard) });
  } catch (error: unknown) {
    if (!isNotModified(error)) throw error;
  }
}

export function homePinHandlers(
  composer: Composer<Context>,
  deps: { chat: Pick<ChatPort, "pinView" | "unpinView">; texts: Texts; locale: Locale },
): void {
  const { chat, texts, locale } = deps;

  composer.callbackQuery(PIN_CALLBACK, async (ctx) => {
    const sourceId = ctx.match[1];
    if (!sourceId) return;
    const result = await chat.pinView(BigInt(ctx.from.id), sourceId);
    switch (result.kind) {
      case "pinned":
        await swap(ctx, unpinButton(texts, result.pin));
        await ctx.answerCallbackQuery({ text: texts.view.pinned });
        return;
      case "already":
        await ctx.answerCallbackQuery({ text: texts.view.alreadyPinned });
        return;
      case "failed":
        await ctx.answerCallbackQuery({ text: errorAlert(locale, result.code), show_alert: true });
        return;
      case "gone":
        await ctx.answerCallbackQuery({ text: texts.view.gone, show_alert: true });
        return;
      default:
        result satisfies never;
    }
  });

  composer.callbackQuery(UNPIN_CALLBACK, async (ctx) => {
    const [, uuid, created, wide, phone] = ctx.match;
    const message = ctx.callbackQuery.message;
    if (!uuid || !message) return;
    await chat.unpinView(BigInt(ctx.from.id), {
      widgetId: `own.${uuid}`,
      created: created === "1",
      wide: wide === "1",
      phone: phone === "1",
    });
    // offering the pin again would need the call, and the data of a button has no room for both ids
    const rows = (message.reply_markup?.inline_keyboard ?? []).map((row) =>
      row.filter(
        (button) => !("callback_data" in button) || button.callback_data !== ctx.callbackQuery.data,
      ),
    );
    await ctx.editMessageReplyMarkup({
      reply_markup: new InlineKeyboard(rows.filter((row) => row.length > 0)),
    });
    await ctx.answerCallbackQuery({ text: texts.view.unpinned });
  });
}
