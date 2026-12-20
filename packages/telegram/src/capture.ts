import type { Locale } from "@mosaic/i18n";
import { type Api, type Composer, type Context, InlineKeyboard } from "grammy";
import { errorAlert, errorMarkdown } from "./errors.ts";
import { marked } from "./marks.ts";
import type {
  CaptureItem,
  CaptureOutcome,
  CapturePort,
  CapturePreset,
  NoAiReason,
} from "./ports/capture.ts";
import { botTexts, format } from "./texts.ts";
import { ChatTransport } from "./transport.ts";

/** `cp:<n|t|r>:<token>` chooses the kind, `cd:<e|h|t|w>:<token>` the time, `cx:<token>` drops the text */
const ITEM_CODES = { note: "n", task: "t", reminder: "r" } as const satisfies Record<
  CaptureItem,
  string
>;
const ITEM_OF: Record<string, CaptureItem> = { n: "note", t: "task", r: "reminder" };
const PRESET_CODES = {
  evening: "e",
  hour: "h",
  tomorrow: "t",
  week: "w",
} as const satisfies Record<CapturePreset, string>;
const PRESET_OF: Record<string, CapturePreset> = {
  e: "evening",
  h: "hour",
  t: "tomorrow",
  w: "week",
};

const TOKEN = "[A-Za-z0-9_-]{16}";
const CHOOSE = new RegExp(`^cp:([ntr]):(${TOKEN})$`);
const WHEN = new RegExp(`^cd:([ehtw]):(${TOKEN})$`);
const CANCEL = new RegExp(`^cx:(${TOKEN})$`);

/** The three buttons under a text that no model will read */
function captureKeyboard(token: string, locale: Locale): InlineKeyboard {
  const texts = botTexts(locale).capture;
  return new InlineKeyboard()
    .text(texts.note, `cp:${ITEM_CODES.note}:${token}`)
    .text(texts.task, `cp:${ITEM_CODES.task}:${token}`)
    .text(texts.reminder, `cp:${ITEM_CODES.reminder}:${token}`);
}

export async function offerCapture(
  api: Api,
  chatId: number,
  locale: Locale,
  offer: { token: string; reason: NoAiReason },
): Promise<void> {
  const texts = botTexts(locale).capture;
  await new ChatTransport(api, chatId).send(
    marked("question", format(texts.offer, { reason: texts.reasons[offer.reason] })),
    captureKeyboard(offer.token, locale),
  );
}

/** What a capture leaves in the chat: the record with "Undo", the question about the time, or why not */
function captureReply(
  outcome: CaptureOutcome,
  locale: Locale,
): { markdown: string; keyboard: InlineKeyboard } {
  const texts = botTexts(locale);
  const { capture } = texts;
  switch (outcome.kind) {
    case "saved": {
      const saved = {
        note: capture.savedNote,
        task: capture.savedTask,
        reminder: capture.savedReminder,
      }[outcome.item];
      return {
        markdown: [
          marked("done", format(saved, { title: outcome.title })),
          outcome.when === null ? "" : format(capture.when, { when: outcome.when }),
        ]
          .filter(Boolean)
          .join("\n"),
        keyboard: outcome.undoable
          ? new InlineKeyboard().text(texts.undo, `un:${outcome.toolCallId}`)
          : new InlineKeyboard(),
      };
    }
    case "needs_date": {
      const at = (preset: CapturePreset): string => `cd:${PRESET_CODES[preset]}:${outcome.token}`;
      return {
        markdown: marked("question", format(capture.ask, { title: outcome.title })),
        keyboard: new InlineKeyboard()
          .text(capture.evening, at("evening"))
          .text(capture.hour, at("hour"))
          .row()
          .text(capture.tomorrow, at("tomorrow"))
          .text(capture.week, at("week"))
          .row()
          .text(capture.cancel, `cx:${outcome.token}`),
      };
    }
    case "gone":
      return { markdown: marked("info", capture.gone), keyboard: new InlineKeyboard() };
    case "rejected":
      return { markdown: errorMarkdown(locale, outcome.code), keyboard: new InlineKeyboard() };
    default:
      return outcome satisfies never;
  }
}

export async function sendCapture(
  api: Api,
  chatId: number,
  locale: Locale,
  outcome: CaptureOutcome,
  replyTo?: number,
): Promise<void> {
  const reply = captureReply(outcome, locale);
  await new ChatTransport(api, chatId).send(reply.markdown, reply.keyboard, replyTo);
}

/** The same, taking the place of the message whose button was pressed */
export async function showCapture(
  api: Api,
  chatId: number,
  messageId: number,
  locale: Locale,
  outcome: CaptureOutcome,
): Promise<void> {
  const reply = captureReply(outcome, locale);
  await new ChatTransport(api, chatId).edit(messageId, reply.markdown, reply.keyboard);
}

/** Quick capture without a model: the commands and the buttons of an offer */
export function registerCapture(bot: Composer<Context>, port: CapturePort, locale: Locale): void {
  const texts = botTexts(locale).capture;

  const command = (name: string, item: CaptureItem, usage: string): void => {
    bot.command(name, async (ctx) => {
      if (ctx.chat.type !== "private" || !ctx.from) return;
      const text = ctx.match.trim();
      if (text === "") {
        await ctx.reply(usage);
        return;
      }
      await sendCapture(
        ctx.api,
        ctx.chat.id,
        locale,
        await port.save(BigInt(ctx.from.id), item, text),
      );
    });
  };
  command("note", "note", texts.usageNote);
  command("task", "task", texts.usageTask);
  command("remind", "reminder", texts.usageReminder);

  /** The message with the buttons becomes the answer, so one text is not saved twice */
  const settle = async (ctx: Context, outcome: CaptureOutcome): Promise<void> => {
    if (outcome.kind === "rejected") {
      await ctx.answerCallbackQuery({
        text: errorAlert(locale, outcome.code),
        show_alert: true,
      });
      return;
    }
    await ctx.answerCallbackQuery();
    const message = ctx.callbackQuery?.message;
    if (!message || !ctx.chat) return;
    await showCapture(ctx.api, ctx.chat.id, message.message_id, locale, outcome);
  };

  bot.callbackQuery(CHOOSE, async (ctx) => {
    const [, code, token] = ctx.match;
    const item = code === undefined ? undefined : ITEM_OF[code];
    if (!item || !token) return;
    await settle(ctx, await port.choose(BigInt(ctx.from.id), token, item));
  });

  bot.callbackQuery(WHEN, async (ctx) => {
    const [, code, token] = ctx.match;
    const preset = code === undefined ? undefined : PRESET_OF[code];
    if (!preset || !token) return;
    await settle(ctx, await port.schedule(BigInt(ctx.from.id), token, preset));
  });

  bot.callbackQuery(CANCEL, async (ctx) => {
    const [, token] = ctx.match;
    if (!token) return;
    await port.cancel(BigInt(ctx.from.id), token);
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(marked("declined", texts.cancelled), {
      reply_markup: new InlineKeyboard(),
    });
  });
}
