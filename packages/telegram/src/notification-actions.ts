import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { sendDraft } from "./drafts.ts";
import { errorAlert } from "./errors.ts";
import { type BotLinks, resolveLinks, screenButton } from "./links.ts";
import { marked } from "./marks.ts";
import type { DraftPort } from "./ports/drafts.ts";
import type { NotificationActionPort } from "./ports/notifications.ts";
import { sendNotification } from "./sender.ts";
import { settleMessage } from "./settle.ts";
import { botTexts } from "./texts.ts";

/** `na:<notification id>:<index>` runs a stored button, `nu:<action id>` takes the run back */
const RUN_CALLBACK = /^na:([0-9a-f-]{36}):([0-3])$/;
const UNDO_CALLBACK = /^nu:([0-9a-f-]{36})$/;

export function registerNotificationActions(
  bot: Composer<Context>,
  port: NotificationActionPort,
  options: BotLinks & { locale: Locale; drafts?: DraftPort | undefined },
): void {
  const texts = botTexts(options.locale);

  bot.callbackQuery(RUN_CALLBACK, async (ctx) => {
    const [, id, index] = ctx.match;
    if (!id || index === undefined) return;
    const result = await port.run(BigInt(ctx.from.id), id, Number(index));
    switch (result.outcome) {
      case "rewritten": {
        await ctx.answerCallbackQuery(texts.notification.done);
        const chat = ctx.chat?.id;
        const shown = ctx.callbackQuery.message?.message_id;
        if (chat === undefined || shown === undefined) return;
        // redrawn at once; the delivery loop finds the same version already on the screen
        const messageId = await sendNotification(
          ctx.api,
          BigInt(chat),
          {
            title: result.title,
            body: result.body,
            actions: { notificationId: id, list: result.actions },
            editMessageId: shown,
          },
          await resolveLinks(options),
        );
        await port.delivered(BigInt(ctx.from.id), id, result.version, messageId);
        return;
      }
      case "done": {
        await ctx.answerCallbackQuery(texts.notification.done);
        const keyboard = new InlineKeyboard();
        if (result.undoId !== undefined)
          keyboard.text(texts.notification.undo, `nu:${result.undoId}`);
        await settleMessage(ctx, marked("done", texts.notification.done), keyboard);
        return;
      }
      case "confirm": {
        await ctx.answerCallbackQuery();
        const chat = ctx.chat?.id;
        if (chat !== undefined) {
          await sendDraft(ctx.api, chat, result.card, options.locale, options, options.drafts);
        }
        return;
      }
      case "failed":
        await ctx.answerCallbackQuery({
          text: errorAlert(options.locale, result.code, {}, result.words),
          show_alert: true,
        });
        return;
      case "gone":
        await ctx.answerCallbackQuery(texts.notification.gone);
        return;
      default:
        result satisfies never;
    }
  });

  bot.callbackQuery(UNDO_CALLBACK, async (ctx) => {
    const id = ctx.match[1];
    if (!id) return;
    const undone = await port.undo(BigInt(ctx.from.id), id);
    await ctx.answerCallbackQuery(undone ? texts.notification.undone : texts.notification.gone);
    if (!undone) return;
    const keyboard = new InlineKeyboard();
    const links = await resolveLinks(options);
    screenButton(keyboard, texts.notification.open, "/", links);
    await settleMessage(ctx, marked("undone", texts.notification.undone), keyboard);
  });
}
