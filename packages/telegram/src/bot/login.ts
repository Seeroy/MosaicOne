import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { marked } from "../marks.ts";
import type { LoginAnswer, LoginOpened, LoginPort } from "../ports/access.ts";
import { LOGIN_PAYLOAD, linkCodeOf } from "../start-links.ts";
import { botTexts, escapeHtml, format } from "../texts.ts";

const DECLINE_CALLBACK = /^lg:n:([0-9a-f-]{36})$/;
// the six digits of the page, with the space or dash some keyboards add
const TYPED_CODE = /^\s*(\d{3})[\s-]?(\d{3})\s*$/;

/** there is deliberately no button that confirms: only the code of the page does */
function openedMessage(opened: LoginOpened, locale: Locale) {
  const texts = botTexts(locale);
  if (opened.kind !== "opened") {
    const text = opened.kind === "limited" ? texts.login.limited : texts.login.expired;
    return { text: marked("info", text), extra: {} };
  }
  const body = format(texts.login.body, {
    device: escapeHtml(opened.userAgent ?? texts.unknownDevice),
    ip: escapeHtml(opened.ip ?? texts.unknownDevice),
  });
  return {
    text: `<b>${marked("security", texts.login.title)}</b>\n\n${body}`,
    extra: {
      parse_mode: "HTML" as const,
      reply_markup: new InlineKeyboard().text(texts.login.decline, `lg:n:${opened.challengeId}`),
    },
  };
}

function answerText(answer: LoginAnswer, locale: Locale): string {
  const texts = botTexts(locale).login;
  switch (answer.kind) {
    case "confirmed":
      return marked("done", texts.confirmed);
    case "wrong":
      return marked("info", format(texts.wrong, { left: answer.left }));
    case "denied":
      return marked("declined", texts.spent);
    case "expired":
      return marked("info", texts.expired);
    default:
      return answer satisfies never;
  }
}

/** goes before everything that reads messages: digits typed for a sign-in never reach the agent */
export function registerLogin(composer: Composer<Context>, login: LoginPort, locale: Locale): void {
  composer.command("start", async (ctx, next) => {
    const link = linkCodeOf(ctx.match, LOGIN_PAYLOAD);
    if (link === null || !ctx.from) return next();
    const message = openedMessage(await login.open(BigInt(ctx.from.id), link), locale);
    await ctx.reply(message.text, message.extra);
  });

  composer.on("message:text", async (ctx, next) => {
    const typed = ctx.message.text.match(TYPED_CODE);
    // a forwarded number was written by somebody else
    if (!typed || ctx.message.forward_origin) return next();
    const answer = await login.answer(BigInt(ctx.from.id), `${typed[1]}${typed[2]}`);
    if (!answer) return next();
    await ctx.reply(answerText(answer, locale));
  });

  composer.callbackQuery(DECLINE_CALLBACK, async (ctx) => {
    const challengeId = ctx.match[1];
    if (!challengeId) return;
    const texts = botTexts(locale).login;
    const outcome = await login.decline(BigInt(ctx.from.id), challengeId);
    await ctx.answerCallbackQuery();
    // the button goes away with the new text, so a request cannot be answered twice
    await ctx.editMessageText(
      outcome === "ok" ? marked("declined", texts.declined) : marked("info", texts.expired),
    );
  });
}
