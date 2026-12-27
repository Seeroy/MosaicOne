import { autoRetry } from "@grammyjs/auto-retry";
import type { Locale } from "@mosaic/i18n";
import { Api, GrammyError, InlineKeyboard } from "grammy";
import type { InputRichMessage } from "grammy/types";
import { z } from "zod";
import { actionKeyboard } from "./action-keyboard.ts";
import { heading } from "./blocks.ts";
import { noLinkPreviews } from "./link-previews.ts";
import { type BotLinks, resolveLinks, type ResolvedLinks, screenButton } from "./links.ts";
import { markdownToHtml, splitMessage } from "./markdown.ts";
import { marked } from "./marks.ts";
import { listedBlocks } from "./notification-blocks.ts";
import { richMarkdown } from "./rich-markdown.ts";
import { snoozeKeyboard } from "./snooze.ts";
import { botTexts, escapeHtml } from "./texts.ts";
import { isNotModified } from "./transport.ts";

export interface TelegramMessage {
  title: string;
  body: string;
  /** the body is markdown of a model, such as a job result; otherwise it is shown as written */
  markdown?: boolean | undefined;
  /** when set, the message carries the snooze buttons that point back at this notification */
  notificationId?: string | undefined;
  /** the language of the owner's profile, for the buttons */
  locale?: Locale | undefined;
  /** buttons of the maker of the notification; they replace the snooze row */
  actions?: { notificationId: string; list: unknown } | undefined;
  /** the message an earlier version became: edited instead of sending another */
  editMessageId?: number | undefined;
  /** the in-app screen of what the message is about; a button when the hub has an address Telegram accepts */
  path?: string | undefined;
}

// read from the ref, since a snoozed result comes back with the hub as its source
const MarkdownRef = z.union([z.object({ jobRunId: z.string() }), z.object({ taskId: z.string() })]);

/** true for the results of jobs and background tasks, whose words are markdown of a model */
export const hasMarkdownBody = (ref: unknown): boolean => MarkdownRef.safeParse(ref).success;

/** What the worker needs from Telegram: say something to the owner. The bot itself lives in the api */
export interface TelegramSender {
  /** a title in bold and a body below it; both are escaped here. The id of the message that now says it */
  send(chatId: bigint, message: TelegramMessage): Promise<number>;
}

/** One notification as a message; the bot of the api and the sender of the worker word it the same way */
export async function sendNotification(
  api: Api,
  chatId: bigint,
  message: TelegramMessage,
  links?: ResolvedLinks,
): Promise<number> {
  const { body, editMessageId } = message;
  const title = marked("notification", message.title);
  const formatted = message.markdown === true && body !== "";
  // a long answer keeps its first part when Telegram refuses it as a rich message
  const shown = formatted ? markdownToHtml(splitMessage(body)[0] ?? "") : escapeHtml(body);
  const text = [`<b>${escapeHtml(title)}</b>`, shown].filter(Boolean).join("\n");
  const keyboard = keyboardOf(message, links);
  const markup = keyboard ? { reply_markup: keyboard } : {};
  const html = { parse_mode: "HTML" as const, ...markup };
  const chat = chatId.toString();
  // a brief and whatever else is written as lists is drawn with Telegram's own lists
  const lists = formatted ? null : listedBlocks(body);
  const rich: InputRichMessage | null = formatted
    ? { markdown: richMarkdown(`**${title}**\n\n${body}`) }
    : lists && { blocks: [heading(title), ...lists] };

  if (editMessageId !== undefined) {
    if (rich && (await taken(() => api.editMessageText(chat, editMessageId, rich, markup))))
      return editMessageId;
    // the owner deleted the message or it is too old: say it anew
    if (await taken(() => api.editMessageText(chat, editMessageId, text, html)))
      return editMessageId;
  }
  if (rich) {
    let sent: number | undefined;
    const send = async () => (sent = (await api.sendRichMessage(chat, rich, markup)).message_id);
    if (await taken(send)) return sent ?? 0;
  }
  return (await api.sendMessage(chat, text, html)).message_id;
}

/** false when Telegram refused the call, which asks for another way of saying the same */
async function taken(call: () => Promise<unknown>): Promise<boolean> {
  try {
    await call();
    return true;
  } catch (error: unknown) {
    if (isNotModified(error)) return true;
    if (error instanceof GrammyError && (error.error_code === 400 || error.error_code === 404))
      return false;
    throw error;
  }
}

function keyboardOf(
  { notificationId, locale, actions, path }: TelegramMessage,
  links: ResolvedLinks | undefined,
): InlineKeyboard | undefined {
  const own = actions
    ? actionKeyboard(actions.notificationId, actions.list, links)
    : notificationId === undefined
      ? undefined
      : snoozeKeyboard(notificationId, locale);
  const open = new InlineKeyboard();
  if (path === undefined || !links || !screenButton(open, botTexts(locale).openItem, path, links))
    return own;
  return new InlineKeyboard([...(own?.inline_keyboard ?? []), ...open.inline_keyboard]);
}

export function createTelegramSender(options: {
  token: string;
  apiRoot?: string | undefined;
  /** where the buttons that open a screen lead; without it messages carry none */
  links?: BotLinks | undefined;
}): TelegramSender {
  const api = new Api(options.token, options.apiRoot ? { apiRoot: options.apiRoot } : {});
  api.config.use(autoRetry({ maxRetryAttempts: 3, maxDelaySeconds: 30 }));
  api.config.use(noLinkPreviews);
  return {
    send: async (chatId, message) =>
      sendNotification(
        api,
        chatId,
        message,
        message.path === undefined && !message.actions
          ? undefined
          : await resolveLinks(options.links ?? {}),
      ),
  };
}

/** The owner blocked the bot: no retry will bring a message through */
export const isBotBlocked = (error: unknown): boolean =>
  error instanceof GrammyError && error.error_code === 403;
