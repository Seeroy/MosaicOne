import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { actionKeyboard } from "./action-keyboard.ts";
import { errorAlert, errorMarkdown } from "./errors.ts";
import { type BotLinks, resolveLinks, type ResolvedLinks, screenButton } from "./links.ts";
import type { AskMessage, AskOutcome, AskPort, AskPress, AskReplyContent } from "./ports/asks.ts";
import { marked } from "./marks.ts";
import { settleMessage } from "./settle.ts";
import { botTexts, escapeHtml, format } from "./texts.ts";
import { ChatTransport } from "./transport.ts";

/** `ak:<ask id>:<press>`: y, n, x, r, c, u, or g and d with an index, as v for a choice */
const ASK_CALLBACK = /^ak:([0-9a-f-]{36}):([ynxrcu]|[gdv]\d)$/;

const SIMPLE = {
  y: "yes",
  n: "no",
  x: "never",
  r: "reply",
  c: "confirm",
  u: "undo",
} as const satisfies Record<string, AskPress["kind"]>;
const INDEXED = { g: "gap", d: "drop", v: "value" } as const;

const isSimple = (code: string): code is keyof typeof SIMPLE => code in SIMPLE;
const isIndexed = (code: string): code is keyof typeof INDEXED => code in INDEXED;

function pressOf(code: string): AskPress | null {
  if (isSimple(code)) return { kind: SIMPLE[code] };
  const [letter = "", ...digits] = code;
  return isIndexed(letter) ? { kind: INDEXED[letter], index: Number(digits.join("")) } : null;
}

function askKeyboard(ask: AskMessage, locale: Locale, links: ResolvedLinks): InlineKeyboard {
  const texts = botTexts(locale).ask;
  const keyboard = new InlineKeyboard();
  const press = (label: string, code: string): InlineKeyboard =>
    keyboard.text(label, `ak:${ask.id}:${code}`);
  if (ask.ready) {
    press(texts.confirm, "c");
    press(texts.discard, "n").row();
    if (ask.items > 1)
      for (let index = 0; index < ask.items; index += 1)
        press(format(texts.drop, { number: index + 1 }), `d${index}`).row();
    screenButton(keyboard, texts.edit, "/", links);
    return keyboard;
  }
  switch (ask.kind) {
    case "follow_up":
      press(texts.yes, "y");
      press(texts.no, "n").row();
      press(texts.never, "x");
      break;
    case "missing":
      for (const [index, label] of ask.choices.slice(0, 4).entries()) {
        press(label, `v${index}`);
        if (index % 3 === 2) keyboard.row();
      }
      keyboard.row();
      press(texts.answer, "r");
      press(texts.skip, "n").row();
      press(texts.never, "x");
      break;
    case "evening": {
      for (const [index, label] of ask.gaps.slice(0, 8).entries()) press(label, `g${index}`).row();
      if (ask.typed) press(texts.tell, "r");
      press(texts.notToday, "n").row();
      press(texts.never, "x").row();
      const own = actionKeyboard(ask.id, ask.actions, links);
      return own
        ? new InlineKeyboard([...keyboard.inline_keyboard, ...own.inline_keyboard])
        : keyboard;
    }
    case "hint":
      if (ask.link !== null && screenButton(keyboard, texts.open, ask.link, links)) keyboard.row();
      press(texts.understood, "y");
      press(texts.noHints, "x");
      break;
    default:
      ask.kind satisfies never;
  }
  return keyboard;
}

const askText = (ask: AskMessage): string =>
  [`<b>${escapeHtml(marked("question", ask.title))}</b>`, escapeHtml(ask.body)]
    .filter(Boolean)
    .join("\n");

/** A question as a message of its own; the id is how a reply to it is recognized later */
export async function sendAsk(
  api: Context["api"],
  chatId: number,
  ask: AskMessage,
  locale: Locale,
  links: ResolvedLinks,
): Promise<number> {
  const sent = await api.sendMessage(chatId, askText(ask), {
    parse_mode: "HTML",
    reply_markup: askKeyboard(ask, locale, links),
  });
  return sent.message_id;
}

type AskOptions = BotLinks & {
  locale: Locale;
  fetchFile: (ctx: Context, fileId: string) => Promise<Uint8Array>;
};

const undoKeyboard = (locale: Locale, undo: string | undefined): InlineKeyboard =>
  undo === undefined
    ? new InlineKeyboard()
    : new InlineKeyboard().text(botTexts(locale).notification.undo, undo);

async function prompt(
  port: AskPort,
  ctx: Context,
  askId: string,
  outcome: Extract<AskOutcome, { outcome: "prompt" }>,
): Promise<void> {
  if (!ctx.chat || !ctx.from) return;
  const sent = await ctx.api.sendMessage(ctx.chat.id, outcome.question, {
    reply_markup: { force_reply: true },
  });
  await port.sent(BigInt(ctx.from.id), askId, sent.message_id, outcome.expects);
}

function registerPresses(bot: Composer<Context>, port: AskPort, options: AskOptions): void {
  const { locale } = options;
  const texts = botTexts(locale).ask;

  bot.callbackQuery(ASK_CALLBACK, async (ctx) => {
    const [, askId, code] = ctx.match;
    const press = code === undefined ? null : pressOf(code);
    if (!askId || !press) return;
    const result = await port.press(BigInt(ctx.from.id), askId, press);
    switch (result.outcome) {
      case "done": {
        await ctx.answerCallbackQuery(texts.saved);
        const one = result.undoId === undefined ? undefined : `nu:${result.undoId}`;
        const undo = undoKeyboard(locale, result.undoAll ? `ak:${askId}:u` : one);
        await settleMessage(ctx, marked("done", texts.saved), undo);
        return;
      }
      case "closed":
        await ctx.answerCallbackQuery();
        await settleMessage(ctx, marked("info", texts.closed[result.as]));
        return;
      case "redraw":
        await ctx.answerCallbackQuery();
        await ctx.editMessageText(askText(result.message), {
          parse_mode: "HTML",
          reply_markup: askKeyboard(result.message, locale, await resolveLinks(options)),
        });
        return;
      case "prompt":
        await ctx.answerCallbackQuery();
        await prompt(port, ctx, askId, result);
        return;
      case "open": {
        await ctx.answerCallbackQuery();
        const keyboard = new InlineKeyboard();
        screenButton(keyboard, texts.open, "/", await resolveLinks(options));
        await ctx.reply(texts.openForm, { reply_markup: keyboard });
        return;
      }
      case "failed":
        await ctx.answerCallbackQuery({
          text: errorAlert(locale, result.code),
          show_alert: true,
        });
        return;
      case "gone":
        await ctx.answerCallbackQuery(texts.gone);
        return;
      default:
        result satisfies never;
    }
  });
}

function registerReplies(bot: Composer<Context>, port: AskPort, options: AskOptions): void {
  const { locale } = options;
  const texts = botTexts(locale).ask;

  /** A reply to a message of a question answers it; every other reply goes on to the chat */
  bot.on(["message:text", "message:voice"], async (ctx, next) => {
    const replied = ctx.message.reply_to_message?.message_id;
    const { text, voice } = ctx.message;
    if (replied === undefined || ctx.chat.type !== "private" || text?.startsWith("/"))
      return next();
    const content: AskReplyContent =
      voice === undefined
        ? { kind: "text", text: text ?? "" }
        : {
            kind: "voice",
            load: async () => ({
              bytes: await options.fetchFile(ctx, voice.file_id),
              fileName: "voice.ogg",
              mime: voice.mime_type ?? "audio/ogg",
            }),
          };
    const result = await port.reply(BigInt(ctx.from.id), replied, content);
    if (result === null) return next();
    switch (result.outcome) {
      case "sorting":
        await ctx.reply(texts.sorting);
        return;
      case "done": {
        const keyboard = new InlineKeyboard();
        if (result.undoId !== undefined)
          keyboard.text(botTexts(locale).notification.undo, `nu:${result.undoId}`);
        await ctx.reply(texts.saved, { reply_markup: keyboard });
        return;
      }
      case "failed":
        await new ChatTransport(ctx.api, ctx.chat.id).send(errorMarkdown(locale, result.code));
        return;
      case "gone":
        await ctx.reply(texts.gone);
        return;
      default:
        result satisfies never;
    }
  });
}

export function registerAsks(bot: Composer<Context>, port: AskPort, options: AskOptions): void {
  registerPresses(bot, port, options);
  registerReplies(bot, port, options);
}
