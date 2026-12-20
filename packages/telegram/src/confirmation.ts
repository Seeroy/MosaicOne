import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import type { ActiveConfirmation, ChatConfirmation, ChatPort } from "./ports/chat.ts";
import { botTexts, format } from "./texts.ts";
import { isNotModified } from "./transport.ts";

/** `cf:<choice>:<conversation id>`; "plus" only warns, "every" and "some" toggle asking before writes */
const CALLBACK = /^cf:(ask|auto|plus|yes|no|every|some):([0-9a-f-]{36})$/;

const CHOICES = [
  { choice: "ask", level: "ask" },
  { choice: "auto", level: "auto" },
  { choice: "plus", level: "auto_plus" },
] as const satisfies ReadonlyArray<{ choice: string; level: ChatConfirmation }>;

async function redraw(ctx: Context, text: string, keyboard: InlineKeyboard): Promise<void> {
  try {
    await ctx.editMessageText(text, { reply_markup: keyboard });
  } catch (error: unknown) {
    if (!isNotModified(error)) throw error;
  }
}

/** the command only shows buttons, a press changes the level (ADR-0047) */
export function registerConfirmation(
  bot: Composer<Context>,
  chat: ChatPort,
  locale?: Locale,
): void {
  const texts = botTexts(locale).confirmation;

  const menu = ({ conversationId, level, askBeforeWrite }: ActiveConfirmation) => {
    const keyboard = new InlineKeyboard();
    for (const item of CHOICES) {
      const mark = item.level === level ? "✓ " : "";
      keyboard.text(`${mark}${texts.levels[item.level]}`, `cf:${item.choice}:${conversationId}`);
    }
    const mark = askBeforeWrite ? "✓ " : "";
    keyboard
      .row()
      .text(`${mark}${texts.every}`, `cf:${askBeforeWrite ? "some" : "every"}:${conversationId}`);
    const hint = level === "ask" && askBeforeWrite ? texts.hints.every : texts.hints[level];
    const text = [format(texts.current, { level: texts.levels[level] }), hint];
    return { text: text.join("\n\n"), keyboard };
  };

  bot.command("auto", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    const active = await chat.activeConfirmation(BigInt(ctx.from?.id ?? 0));
    if (!active) return;
    const { text, keyboard } = menu(active);
    await ctx.reply(text, { reply_markup: keyboard });
  });

  bot.callbackQuery(CALLBACK, async (ctx) => {
    const [, choice, conversationId] = ctx.match;
    if (!choice || !conversationId) return;
    const telegramId = BigInt(ctx.from.id);
    const active = await chat.activeConfirmation(telegramId);
    // a button of an earlier talk must not raise the level of one the owner has left
    if (!active || active.conversationId !== conversationId) {
      await ctx.answerCallbackQuery({ text: texts.stale, show_alert: true });
      return;
    }
    if (choice === "plus" && active.level !== "auto_plus") {
      await ctx.answerCallbackQuery();
      await redraw(
        ctx,
        texts.warning,
        new InlineKeyboard()
          .text(texts.enable, `cf:yes:${conversationId}`)
          .text(texts.cancel, `cf:no:${conversationId}`),
      );
      return;
    }
    if (choice === "every" || choice === "some") {
      const askBeforeWrite = choice === "every";
      await chat.setAskBeforeWrite(telegramId, askBeforeWrite);
      await ctx.answerCallbackQuery();
      const { text, keyboard } = menu({ ...active, askBeforeWrite });
      await redraw(ctx, text, keyboard);
      return;
    }
    const level =
      choice === "no"
        ? active.level
        : choice === "yes" || choice === "plus"
          ? "auto_plus"
          : choice === "auto"
            ? "auto"
            : "ask";
    if (level !== active.level) {
      if (!(await chat.setConfirmation(telegramId, conversationId, level))) {
        await ctx.answerCallbackQuery({ text: texts.stale, show_alert: true });
        return;
      }
    }
    await ctx.answerCallbackQuery();
    const { text, keyboard } = menu({ ...active, level });
    await redraw(ctx, text, keyboard);
  });
}
