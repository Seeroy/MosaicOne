import type { Locale } from "@mosaic/i18n";
import type { UiNode } from "@mosaic/renderer";
import { type Api, type Composer, type Context, InlineKeyboard } from "grammy";
import { contentOf, type RichContent } from "./blocks.ts";
import { armedKeyboard } from "./deletion.ts";
import { errorAlert, errorMarkdown } from "./errors.ts";
import { type BotLinks, type ResolvedLinks, resolveLinks, screenButton } from "./links.ts";
import { marked } from "./marks.ts";
import type { DraftCard, DraftDecision, DraftPort } from "./ports/drafts.ts";
import { settleMessage } from "./settle.ts";
import { botTexts } from "./texts.ts";
import { ChatTransport } from "./transport.ts";

/** `md:<action>:<draft id>:<revision>`, revision ties a yes to what was on screen; deletions take two presses */
const DRAFT_CALLBACK = /^md:([ynaxk]):([0-9a-f-]{36}):([A-Za-z0-9_-]{8})$/;

type DraftAction = "y" | "n" | "a" | "x" | "k";

const dataOf = (card: DraftCard, action: DraftAction): string =>
  `md:${action}:${card.id}:${card.revision}`;

const note = (text: string): UiNode => ({ type: "text", text });

/** The card of a draft of a module: what would be written, and the buttons the write policy allows here */
export function draftMessage(
  card: DraftCard,
  locale: Locale,
  links: ResolvedLinks,
): { content: RichContent; keyboard: InlineKeyboard } {
  const texts = botTexts(locale).draft;
  const body: UiNode = card.node ?? { type: "kv", items: card.rows.map((row) => ({ ...row })) };
  const content = contentOf({
    type: "card",
    title: marked(card.destructive ? "danger" : "confirm", card.title),
    sub: card.moduleName,
    children: [
      body,
      ...(card.duplicate ? [note(texts.duplicate)] : []),
      ...(card.note === null ? [] : [note(card.note)]),
      ...(card.destructive ? [note(texts.destructive)] : []),
      ...(card.available ? [] : [note(texts.unavailable)]),
    ],
  });

  const keyboard = new InlineKeyboard();
  if (card.available) {
    if (card.destructive) keyboard.text(texts.arm, dataOf(card, "a"));
    else keyboard.text(card.kind === "entity" ? texts.save : texts.confirm, dataOf(card, "y"));
  }
  keyboard.text(texts.decline, dataOf(card, "n"));
  if (card.destructive) screenButton(keyboard.row(), texts.openWeb, "/", links);
  else if (card.editable && card.available) screenButton(keyboard.row(), texts.edit, "/", links);
  return { content, keyboard };
}

/** Sends the card and remembers its message, so that a reply to it can change the draft */
export async function sendDraft(
  api: Api,
  chatId: number,
  card: DraftCard,
  locale: Locale,
  links: BotLinks,
  drafts: DraftPort | undefined,
): Promise<number> {
  const message = draftMessage(card, locale, await resolveLinks(links));
  const messageId = await new ChatTransport(api, chatId).card(message.content, message.keyboard);
  // the private chat of the owner has their own id
  await drafts?.sent(BigInt(chatId), [card.id], messageId);
  return messageId;
}

export function registerDrafts(
  bot: Composer<Context>,
  port: DraftPort,
  options: BotLinks & { locale: Locale },
): void {
  const texts = botTexts(options.locale).draft;

  async function redraw(ctx: Context, chatId: number, card: DraftCard): Promise<void> {
    const message = draftMessage(card, options.locale, await resolveLinks(options));
    const id = ctx.callbackQuery?.message?.message_id;
    if (id !== undefined)
      await new ChatTransport(ctx.api, chatId).redraw(id, message.content, message.keyboard);
  }

  async function after(ctx: Context, chatId: number, result: DraftDecision): Promise<void> {
    switch (result.outcome) {
      case "saved":
      case "declined":
        await ctx.answerCallbackQuery();
        await settleMessage(
          ctx,
          result.outcome === "saved"
            ? marked("done", texts.saved)
            : marked("declined", texts.declined),
        );
        return;
      case "changed":
        await ctx.answerCallbackQuery({ text: texts.changed, show_alert: true });
        await redraw(ctx, chatId, result.card);
        return;
      case "unarmed":
        await ctx.answerCallbackQuery({ text: texts.unarmed, show_alert: true });
        await redraw(ctx, chatId, result.card);
        return;
      case "gone":
        await ctx.answerCallbackQuery();
        await settleMessage(ctx, marked("info", texts.gone));
        return;
      case "failed":
        // the draft still waits, so its buttons stay for another try
        await ctx.answerCallbackQuery({
          text: errorAlert(options.locale, result.code, {}, result.words),
          show_alert: true,
        });
        await new ChatTransport(ctx.api, chatId).send(
          errorMarkdown(options.locale, result.code, {}, result.words),
        );
        return;
      default:
        result satisfies never;
    }
  }

  bot.callbackQuery(DRAFT_CALLBACK, async (ctx) => {
    const [, action, draftId, revision] = ctx.match;
    const chatId = ctx.chat?.id;
    if (!draftId || !revision || chatId === undefined) return;
    // the owner is the verified sender; the id is only a pointer the api checks against them
    const sender = BigInt(ctx.from.id);
    if (action === "a") {
      const armed = await port.arm(sender, draftId, revision);
      if (armed.outcome !== "armed") {
        await after(
          ctx,
          chatId,
          armed.outcome === "gone" ? armed : { ...armed, outcome: "changed" },
        );
        return;
      }
      await ctx.answerCallbackQuery({ text: texts.armAlert, show_alert: true });
      const back = dataOf(armed.card, "k");
      const yes = dataOf(armed.card, "x");
      await ctx.editMessageReplyMarkup({ reply_markup: armedKeyboard(texts, { back, yes }) });
      return;
    }
    if (action === "k") {
      await ctx.answerCallbackQuery();
      const card = await port.card(sender, draftId);
      if (card) await redraw(ctx, chatId, card);
      else await settleMessage(ctx, marked("info", texts.gone));
      return;
    }
    const approve = action !== "n";
    await after(
      ctx,
      chatId,
      await port.decide(sender, draftId, revision, approve, { second: action === "x" }),
    );
  });
}
