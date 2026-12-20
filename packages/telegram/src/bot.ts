import { autoRetry } from "@grammyjs/auto-retry";
import { DEFAULT_LOCALE, type Locale } from "@mosaic/i18n";
import { Bot, type Composer, type Context, webhookCallback } from "grammy";
import { sendTrustRequest } from "./approvals.ts";
import { showBackground } from "./background.ts";
import { deliverNotification, type DeliveryContext, linksOf, redrawView } from "./bot/delivery.ts";
import { knownSendersOnly, reportFailures } from "./bot/gate.ts";
import { chatOptions, localeHandlers } from "./bot/handlers.ts";
import { botMenu } from "./bot/menu.ts";
import type { BotOptions } from "./bot/options.ts";
import { createChatState } from "./chat/options.ts";
import { resumeRun } from "./chat/resume.ts";
import { chatScope } from "./chat/scope.ts";
import { downloadByPath } from "./files.ts";
import { closeInstallQuestion, sendInstallQuestion } from "./install-approvals.ts";
import { noLinkPreviews } from "./link-previews.ts";
import { resolveLinks } from "./links.ts";
import type { InstallOutcome, InstallQuestion, TrustRequest } from "./ports/access.ts";
import type { BackgroundCard } from "./ports/background.ts";
import type { OwedRun } from "./ports/chat.ts";
import type { ShownView } from "./ports/chat-events.ts";
import type { InteractiveDelivery } from "./ports/notifications.ts";
import { inTopic, sendIntoTopic } from "./topics.ts";

/** Everything the bot handles; Telegram sends `widget_query` and the draft stop only when they are listed */
export const ALLOWED_UPDATES = [
  "message",
  "edited_message",
  "callback_query",
  "my_chat_member",
  "widget_query",
  "stopped_message_generation",
] as const;

export interface MosaicBot {
  bot: Bot;
  sendTrustRequest(telegramId: bigint, request: TrustRequest): Promise<void>;
  /** asks the administrator about a package started elsewhere; the id of the message with the buttons */
  sendInstallQuestion(telegramId: bigint, question: InstallQuestion): Promise<number>;
  /** the question was answered on the web or went stale: the outcome replaces it */
  closeInstallQuestion(
    telegramId: bigint,
    messageId: number,
    closed: { outcome: InstallOutcome; name: Record<Locale, string>; version: string },
  ): Promise<void>;
  /** only the bot process can send buttons; returns the first message id, which replies point to */
  deliver(telegramId: bigint, delivery: InteractiveDelivery): Promise<number | null>;
  /** sends the message of a background task, or edits it; the id of the message that now shows it */
  showBackground(
    telegramId: bigint,
    card: BackgroundCard,
    messageId: number | null,
  ): Promise<number>;
  /** goes on telling a run that a process before this one left untold */
  resume(telegramId: bigint, owed: OwedRun): Promise<void>;
  /** fresh data for the widgets of a view */
  redraw(telegramId: bigint, view: ShownView): Promise<void>;
  /** puts the commands into the menu of the chat; they are only listed when the bot is a chat */
  registerCommands(): Promise<void>;
  /** the same for one chat, for an account whose modules are not those of the default menu */
  registerCommandsFor(telegramId: bigint): Promise<void>;
  /** the commands of the menu in one language */
  commands(locale: Locale): Array<{ command: string; description: string }>;
  /** handler for POST requests from Telegram, checks the secret header itself */
  webhook(secretToken: string): (request: Request) => Promise<Response>;
}

export function createBot(options: BotOptions): MosaicBot {
  const fallback = options.locale ?? DEFAULT_LOCALE;
  const localeOf = async (telegramId: bigint): Promise<Locale> =>
    (await options.directory.localeOf?.(telegramId)) ?? fallback;
  const bot = new Bot(options.token, {
    ...(options.botInfo && { botInfo: options.botInfo }),
    ...(options.apiRoot && { client: { apiRoot: options.apiRoot } }),
  });
  bot.api.config.use(autoRetry({ maxRetryAttempts: 3, maxDelaySeconds: 30 }));
  bot.api.config.use(sendIntoTopic);
  bot.api.config.use(noLinkPreviews);

  bot.use(knownSendersOnly(options));
  bot.use(inTopic);
  bot.use(reportFailures(options, localeOf));

  const shared = { download: downloadByPath(options), state: createChatState() };
  const handlers = (locale: Locale): Composer<Context> => localeHandlers(options, locale, shared);
  const byLocale: Record<Locale, Composer<Context>> = { ru: handlers("ru"), en: handlers("en") };
  bot.lazy(async (ctx) => {
    const sender = ctx.from?.id ?? ctx.update.stopped_message_generation?.chat.id ?? 0;
    return byLocale[await localeOf(BigInt(sender))];
  });

  const delivery: DeliveryContext = { api: bot.api, options, localeOf };
  const menu = (locale: Locale) => botMenu(options, locale);

  return {
    bot,
    deliver: (telegramId, notification) => deliverNotification(delivery, telegramId, notification),
    redraw: (telegramId, view) => redrawView(delivery, telegramId, view),
    resume: async (telegramId, owed) => {
      const chat = chatOptions(options, await localeOf(telegramId), shared);
      if (chat) resumeRun(chatScope(chat), bot.api, telegramId, owed);
    },
    showBackground: async (telegramId, card, messageId) =>
      showBackground(
        bot.api,
        Number(telegramId),
        card,
        messageId,
        await localeOf(telegramId),
        linksOf(options),
      ),
    commands: menu,
    registerCommandsFor: async (telegramId) => {
      if (!options.chat) return;
      // a menu of the chat's own wins over the default one, whatever language the client asks in
      const scope = { type: "chat", chat_id: Number(telegramId) } as const;
      const locale = await localeOf(telegramId);
      await bot.api.setMyCommands(menu(locale), { scope });
    },
    sendTrustRequest: async (telegramId, request) =>
      sendTrustRequest(bot.api, telegramId, await localeOf(telegramId), request),
    sendInstallQuestion: async (telegramId, question) =>
      sendInstallQuestion(
        bot.api,
        telegramId,
        await localeOf(telegramId),
        question,
        await resolveLinks(options),
      ),
    closeInstallQuestion: async (telegramId, messageId, closed) =>
      closeInstallQuestion(bot.api, telegramId, messageId, await localeOf(telegramId), closed),
    registerCommands: async () => {
      if (!options.chat) return;
      // the menu follows the language of the Telegram client, the profile is not known to Telegram
      await bot.api.setMyCommands(menu(fallback));
      await bot.api.setMyCommands(menu("en"), { language_code: "en" });
    },
    webhook: (secretToken) => webhookCallback(bot, "std/http", { secretToken }),
  };
}
