import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { marked } from "./marks.ts";
import type { SnoozePort, SnoozePreset } from "./ports/notifications.ts";
import { settleMessage } from "./settle.ts";
import { botTexts, format } from "./texts.ts";

/** Short codes keep callback_data far under 64 bytes: `sn:<code>:<notification id>` */
const CODES = { "15m": "15", "1h": "60", tomorrow: "T" } as const satisfies Record<
  SnoozePreset,
  string
>;
const PRESET_OF: Record<string, SnoozePreset> = { "15": "15m", "60": "1h", T: "tomorrow" };

const SNOOZE_CALLBACK = /^sn:(15|60|T):([0-9a-f-]{36})$/;

/** The buttons under a notification: the same message again later, 15 minutes, an hour or tomorrow morning */
export function snoozeKeyboard(notificationId: string, locale?: Locale): InlineKeyboard {
  const texts = botTexts(locale).snooze;
  return new InlineKeyboard()
    .text(texts.m15, `sn:${CODES["15m"]}:${notificationId}`)
    .text(texts.h1, `sn:${CODES["1h"]}:${notificationId}`)
    .text(texts.tomorrow, `sn:${CODES.tomorrow}:${notificationId}`);
}

export function registerSnooze(bot: Composer<Context>, port: SnoozePort, locale?: Locale): void {
  const texts = botTexts(locale).snooze;
  bot.callbackQuery(SNOOZE_CALLBACK, async (ctx) => {
    const [, code, notificationId] = ctx.match;
    const preset = code === undefined ? undefined : PRESET_OF[code];
    if (!preset || !notificationId) return;
    // the owner is the verified sender; the notification id is only a pointer the api checks against them
    const result = await port.snooze(BigInt(ctx.from.id), notificationId, preset);
    await ctx.answerCallbackQuery();
    const message = ctx.callbackQuery.message;
    const status = result
      ? marked("later", format(texts.done, { time: result.until }))
      : marked("info", texts.gone);
    // the buttons of the snooze go away, so one notification is not snoozed twice; the way into the app stays
    const links = (
      message && "reply_markup" in message ? message.reply_markup : undefined
    )?.inline_keyboard
      .map((row) => row.filter((button) => "url" in button || "web_app" in button))
      .filter((row) => row.length > 0);
    await settleMessage(ctx, status, new InlineKeyboard(links ?? []));
  });
}
