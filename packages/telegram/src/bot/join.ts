import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { hubKeyboard, resolveLinks } from "../links.ts";
import { marked } from "../marks.ts";
import type { JoinOutcome, JoinPort, Newcomer } from "../ports/access.ts";
import { JOIN_PAYLOAD, LINK_CODE_PATTERN, linkCodeOf } from "../start-links.ts";
import { botTexts } from "../texts.ts";
import type { BotOptions } from "./options.ts";

const ACCEPT = new RegExp(`^jn:y:(${LINK_CODE_PATTERN})$`);
const DECLINE = "jn:n";
const ANY_JOIN = /^jn:/;
const START = /^\/start(?:@\w+)?\s+(\S+)\s*$/;

/** a stranger has no profile yet, so the language of their Telegram speaks for it */
export const localeOfTelegram = (code: string | undefined): Locale =>
  code === undefined || code.startsWith("ru") ? "ru" : "en";

const newcomerOf = (from: NonNullable<Context["from"]>): Newcomer => ({
  telegramId: BigInt(from.id),
  username: from.username ?? null,
  name: [from.first_name, from.last_name].filter(Boolean).join(" "),
  language: localeOfTelegram(from.language_code),
});

const offerKeyboard = (code: string, locale: Locale): InlineKeyboard => {
  const texts = botTexts(locale).join;
  return new InlineKeyboard().text(texts.accept, `jn:y:${code}`).text(texts.decline, DECLINE);
};

/** The only things a stranger may do: open an invitation and answer its offer. Anything else is silence */
export async function answerNewcomer(
  ctx: Context,
  options: BotOptions,
  join: JoinPort,
): Promise<void> {
  if (!ctx.from || ctx.chat?.type !== "private") return;
  const payload = ctx.message?.text?.match(START)?.[1];
  const opened = payload === undefined ? null : linkCodeOf(payload, JOIN_PAYLOAD);
  const pressed = ctx.callbackQuery?.data;
  if (opened === null && !(pressed !== undefined && ANY_JOIN.test(pressed))) return;
  if (options.updates && !(await options.updates.claim(ctx.update.update_id))) return;
  const newcomer = newcomerOf(ctx.from);
  const texts = botTexts(newcomer.language).join;

  if (opened !== null) {
    const offer = await join.offer(newcomer.telegramId, opened);
    if (offer === "silent") return;
    if (offer === "dead") await ctx.reply(marked("info", texts.dead));
    else await ctx.reply(texts.offer, { reply_markup: offerKeyboard(opened, newcomer.language) });
    return;
  }

  await ctx.answerCallbackQuery();
  const code = pressed?.match(ACCEPT)?.[1];
  if (code === undefined) {
    if (pressed === DECLINE) await ctx.editMessageText(marked("declined", texts.declined));
    return;
  }
  await showOutcome(ctx, options, newcomer.language, await join.accept(newcomer, code));
}

async function showOutcome(
  ctx: Context,
  options: BotOptions,
  locale: Locale,
  outcome: JoinOutcome,
): Promise<void> {
  const texts = botTexts(locale);
  if (outcome === "silent") return;
  if (outcome === "dead") {
    await ctx.editMessageText(marked("info", texts.join.dead));
    return;
  }
  await ctx.editMessageText(marked("done", texts.join.joined));
  // the menu button of the chat and the buttons of the hub exist from now on
  await options.started?.();
  const keyboard = hubKeyboard(texts.open, await resolveLinks(options));
  await ctx.reply(texts.start, keyboard ? { reply_markup: keyboard } : {});
}

/** The same link and buttons in the hands of somebody who already has an account */
export function registerJoinedAlready(composer: Composer<Context>, locale: Locale): void {
  const texts = botTexts(locale).join;
  composer.command("start", async (ctx, next) => {
    if (linkCodeOf(ctx.match, JOIN_PAYLOAD) === null) return next();
    await ctx.reply(marked("info", texts.already));
  });
  composer.callbackQuery(ANY_JOIN, async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(marked("info", texts.already));
  });
}
