import { type Composer, type Context, InlineKeyboard } from "grammy";

/** the confirm button sits below "Back", so a double tap lands on "Back" (ADR-0064) */
export const armedKeyboard = (
  texts: { back: string; armed: string },
  callbacks: { back: string; yes: string },
): InlineKeyboard =>
  new InlineKeyboard().text(texts.back, callbacks.back).row().text(texts.armed, callbacks.yes);

/** `da:` arms the card of a deletion, `dk:` goes back from the armed card, `dx:` runs it */
const ARM_CALLBACK = /^da:([0-9a-f-]{36})$/;
const BACK_CALLBACK = /^dk:([0-9a-f-]{36})$/;
const RUN_CALLBACK = /^dx:([0-9a-f-]{36})$/;

interface DeletionTexts {
  arm: string;
  decline: string;
  openWeb: string;
  back: string;
  armed: string;
  armAlert: string;
  gone: string;
}

/** The first buttons of a deletion the agent asks for */
export function deletionKeyboard(
  texts: DeletionTexts,
  toolCallId: string,
  webUrl: string | undefined,
): InlineKeyboard {
  const keyboard = new InlineKeyboard()
    .text(texts.arm, `da:${toolCallId}`)
    .text(texts.decline, `dc:n:${toolCallId}`);
  const link = webUrl === undefined ? "" : `${webUrl.replace(/\/$/, "")}/chats`;
  if (link.startsWith("https://")) keyboard.row().url(texts.openWeb, link);
  return keyboard;
}

export function registerDeletion(
  bot: Composer<Context>,
  options: {
    texts: DeletionTexts;
    webUrl: string | undefined;
    arm(telegramId: bigint, toolCallId: string): Promise<boolean>;
    run(ctx: Context, toolCallId: string): Promise<void>;
    /** replaces the buttons of a card that has nothing left to decide */
    settle(ctx: Context, status: string): Promise<void>;
  },
): void {
  const { texts } = options;
  bot.callbackQuery(ARM_CALLBACK, async (ctx) => {
    const [, toolCallId] = ctx.match;
    if (!toolCallId) return;
    if (!(await options.arm(BigInt(ctx.from.id), toolCallId))) {
      await ctx.answerCallbackQuery();
      await options.settle(ctx, texts.gone);
      return;
    }
    await ctx.answerCallbackQuery({ text: texts.armAlert, show_alert: true });
    const keyboard = armedKeyboard(texts, { back: `dk:${toolCallId}`, yes: `dx:${toolCallId}` });
    await ctx.editMessageReplyMarkup({ reply_markup: keyboard });
  });

  bot.callbackQuery(BACK_CALLBACK, async (ctx) => {
    const [, toolCallId] = ctx.match;
    if (!toolCallId) return;
    await ctx.answerCallbackQuery();
    await ctx.editMessageReplyMarkup({
      reply_markup: deletionKeyboard(texts, toolCallId, options.webUrl),
    });
  });

  bot.callbackQuery(RUN_CALLBACK, async (ctx) => {
    const [, toolCallId] = ctx.match;
    if (toolCallId) await options.run(ctx, toolCallId);
  });
}
