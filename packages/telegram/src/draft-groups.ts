import type { Locale } from "@mosaic/i18n";
import { type Headline, headlineOf, type RowNode } from "@mosaic/renderer";
import { createHash } from "node:crypto";
import { type Api, type Composer, type Context, InlineKeyboard } from "grammy";
import { contentOf, type RichContent } from "./blocks.ts";
import { draftMessage, sendDraft } from "./drafts.ts";
import { errorAlert } from "./errors.ts";
import { type BotLinks, resolveLinks } from "./links.ts";
import { marked } from "./marks.ts";
import type { DraftCard, DraftGroupDecision, DraftPort } from "./ports/drafts.ts";
import { settleMessage } from "./settle.ts";
import { botTexts, format } from "./texts.ts";
import { ChatTransport } from "./transport.ts";

/** `mg:<action>:<revision>`; which drafts they are is told by the message itself */
const GROUP_CALLBACK = /^mg:([ys]):([A-Za-z0-9_-]{8})$/;

const MAX_NOTE = 160;

/** changes with what the message lists, so a yes counts only for what was shown */
export const draftGroupRevision = (cards: readonly DraftCard[]): string =>
  createHash("sha256")
    .update(
      cards
        .map((card) => `${card.id}:${card.revision}`)
        .toSorted()
        .join(),
    )
    .digest("base64url")
    .slice(0, 8);

const headline = (card: DraftCard): Headline =>
  card.node
    ? headlineOf(card.node, card.title)
    : {
        title: card.title,
        sub: null,
        facts: card.rows.map((row) => `${row.label}: ${row.value}`),
      };

function rowsOf(cards: readonly DraftCard[], duplicate: string): RowNode[] {
  const told = cards.map((card) => ({ card, ...headline(card) }));
  // days of one report are told apart by what stands under the title
  const alike = told.every(({ title, sub }) => title === told[0]?.title && sub !== null);
  return told.map(({ card, title, sub, facts }) => {
    const note = [...facts, ...(card.duplicate ? [duplicate] : []), card.note]
      .filter(Boolean)
      .join(", ");
    return {
      type: "row",
      title: alike && sub !== null ? sub : [title, sub].filter(Boolean).join(" · "),
      ...(note !== "" && {
        note: note.length <= MAX_NOTE ? note : `${note.slice(0, MAX_NOTE - 3)}...`,
      }),
    };
  });
}

function groupMessage(
  cards: readonly DraftCard[],
  locale: Locale,
): { content: RichContent; keyboard: InlineKeyboard } {
  const texts = botTexts(locale).draft;
  const revision = draftGroupRevision(cards);
  return {
    content: contentOf({
      type: "card",
      title: marked("confirm", format(texts.group, { n: String(cards.length) })),
      ...(cards[0] && { sub: cards[0].moduleName }),
      children: [{ type: "list", items: rowsOf(cards, texts.duplicate) }],
    }),
    keyboard: new InlineKeyboard()
      .text(texts.saveAll, `mg:y:${revision}`)
      .text(texts.oneByOne, `mg:s:${revision}`),
  };
}

/** Several drafts of a module share one message; the id of the first message sent */
export async function sendDrafts(
  api: Api,
  chatId: number,
  cards: readonly DraftCard[],
  locale: Locale,
  links: BotLinks,
  drafts: DraftPort | undefined,
): Promise<number | null> {
  // what cannot be saved right now needs a card that says so
  if (drafts && cards.length > 1 && cards.every((card) => card.available && !card.destructive)) {
    const message = groupMessage(cards, locale);
    const messageId = await new ChatTransport(api, chatId).card(message.content, message.keyboard);
    const ids = cards.map((card) => card.id);
    // the private chat of the owner has their own id
    await drafts.sent(BigInt(chatId), ids, messageId);
    return messageId;
  }
  let first: number | null = null;
  for (const card of cards) {
    const messageId = await sendDraft(api, chatId, card, locale, links, drafts);
    first ??= messageId;
  }
  return first;
}

export function registerDraftGroups(
  bot: Composer<Context>,
  port: DraftPort,
  options: BotLinks & { locale: Locale },
): void {
  const { locale } = options;
  const texts = botTexts(locale).draft;

  /** what the message holds now, with buttons for exactly that */
  async function redraw(ctx: Context, chatId: number, messageId: number, cards: DraftCard[]) {
    const [only] = cards;
    const message =
      cards.length === 1 && only
        ? draftMessage(only, locale, await resolveLinks(options))
        : groupMessage(cards, locale);
    await new ChatTransport(ctx.api, chatId).redraw(messageId, message.content, message.keyboard);
  }

  async function after(
    ctx: Context,
    chatId: number,
    messageId: number,
    result: DraftGroupDecision,
  ): Promise<void> {
    switch (result.outcome) {
      case "gone":
        await settleMessage(ctx, marked("info", texts.gone));
        return;
      case "changed":
        await redraw(ctx, chatId, messageId, result.cards);
        return;
      case "decided": {
        const { saved, failed } = result;
        const status = [
          marked(
            failed.length > 0 ? "failed" : "done",
            format(texts.groupSaved, { n: `${saved}` }),
          ),
          ...failed.map(({ code, words }) => errorAlert(locale, code, {}, words)),
        ];
        await settleMessage(ctx, status.join("\n"));
        // they still wait, so each gets buttons for another try
        for (const { card } of failed)
          await sendDraft(ctx.api, chatId, card, locale, options, port);
        return;
      }
      default:
        result satisfies never;
    }
  }

  bot.callbackQuery(GROUP_CALLBACK, async (ctx) => {
    const [, action, revision] = ctx.match;
    const chatId = ctx.chat?.id;
    const messageId = ctx.callbackQuery.message?.message_id;
    if (!revision || chatId === undefined || messageId === undefined) return;
    // the owner is the verified sender; the message only points at drafts the api looks up among theirs
    const sender = BigInt(ctx.from.id);
    const cards = await port.group(sender, messageId);
    if (cards.length > 0 && draftGroupRevision(cards) !== revision) {
      await ctx.answerCallbackQuery({ text: texts.groupChanged, show_alert: true });
      await redraw(ctx, chatId, messageId, cards);
      return;
    }
    // answered at once: several writes may take longer than Telegram waits for the button
    await ctx.answerCallbackQuery();
    if (cards.length === 0) {
      await after(ctx, chatId, messageId, { outcome: "gone" });
      return;
    }
    if (action === "y") {
      await after(ctx, chatId, messageId, await port.saveGroup(sender, messageId, revision));
      return;
    }
    // one press: the cards that follow carry their own buttons
    await ctx.editMessageReplyMarkup();
    for (const card of cards) await sendDraft(ctx.api, chatId, card, locale, options, port);
  });
}
