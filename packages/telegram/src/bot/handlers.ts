import type { Locale } from "@mosaic/i18n";
import { Composer, type Context } from "grammy";
import { registerApprovals } from "../approvals.ts";
import { registerInstallApprovals } from "../install-approvals.ts";
import { registerAsks } from "../asks.ts";
import { registerBackground } from "../background.ts";
import { registerCalendar } from "../calendar.ts";
import { registerCapture } from "../capture.ts";
import { registerChat } from "../chat.ts";
import type { ChatChannelOptions, ChatState } from "../chat/options.ts";
import { registerDraftGroups } from "../draft-groups.ts";
import { registerDrafts } from "../drafts.ts";
import { registerMemory } from "../memory.ts";
import { hubKeyboard, resolveLinks } from "../links.ts";
import { registerModuleCommands } from "../module-commands.ts";
import { registerNotificationActions } from "../notification-actions.ts";
import { registerSnooze } from "../snooze.ts";
import { botTexts } from "../texts.ts";
import { registerJoinedAlready } from "./join.ts";
import { registerLogin } from "./login.ts";
import type { BotOptions } from "./options.ts";
import { writtenByOwner } from "./own-message.ts";

/** What the handlers of all languages have in common */
export interface Shared {
  download(filePath: string): Promise<Uint8Array>;
  state: ChatState;
}

/** The chat of the agent in one language, null for a bot that only signs the owner in */
export function chatOptions(
  options: BotOptions,
  locale: Locale,
  { download, state }: Shared,
): ChatChannelOptions | null {
  if (!options.chat) return null;
  return {
    chat: options.chat,
    capture: options.capture,
    forwards: options.forwards,
    moduleCommands: options.moduleCommands,
    drafts: options.drafts,
    download,
    state,
    locale,
    webUrl: options.webUrl,
    miniApp: options.miniApp,
    log: options.log,
    ...(options.editIntervalMs !== undefined && { live: { intervalMs: options.editIntervalMs } }),
  };
}

/** Every handler of the bot in one language; the profile of the sender picks the set */
export function localeHandlers(
  options: BotOptions,
  locale: Locale,
  shared: Shared,
): Composer<Context> {
  const { download } = shared;
  const links = { webUrl: options.webUrl, miniApp: options.miniApp };
  const texts = botTexts(locale);
  const composer = new Composer<Context>();
  // a command forwarded to the bot falls through to the forward handler
  const typed = (): Composer<Context> => composer.filter(writtenByOwner);

  // first, so that their links of /start and the typed code are read before anything else
  registerLogin(typed(), options.login, locale);
  registerJoinedAlready(typed(), locale);

  typed().command("start", async (ctx) => {
    // Telegram may refuse the menu button of a chat that has not started yet
    await options.started?.();
    const keyboard = hubKeyboard(texts.open, await resolveLinks(options));
    await ctx.reply(texts.start, keyboard ? { reply_markup: keyboard } : {});
  });

  if (options.approvals) registerApprovals(composer, options.approvals, locale);
  if (options.installApprovals)
    registerInstallApprovals(composer, options.installApprovals, locale);
  if (options.snooze) registerSnooze(composer, options.snooze, locale);
  if (options.background) registerBackground(composer, options.background, locale, links);
  if (options.notificationActions)
    registerNotificationActions(composer, options.notificationActions, {
      locale,
      drafts: options.drafts,
      ...links,
    });
  // before the chat: a reply to a question is its answer, not a message to the assistant
  if (options.asks)
    registerAsks(composer, options.asks, {
      locale,
      ...links,
      fetchFile: async (ctx, fileId) => {
        const file = await ctx.api.getFile(fileId);
        if (file.file_path === undefined) throw new Error("Telegram gave no path for the file");
        return download(file.file_path);
      },
    });
  if (options.calendar)
    registerCalendar(typed(), options.calendar, {
      locale,
      ...links,
    });
  if (options.memory) registerMemory(typed(), options.memory, { locale, ...links });
  if (options.capture) registerCapture(typed(), options.capture, locale);
  if (options.drafts) {
    registerDrafts(composer, options.drafts, { locale, ...links });
    registerDraftGroups(composer, options.drafts, { locale, ...links });
  }
  if (options.moduleCommands)
    registerModuleCommands(typed(), options.moduleCommands, {
      locale,
      drafts: options.drafts,
      ...links,
    });
  const chat = chatOptions(options, locale, shared);
  if (chat) registerChat(composer, chat);
  return composer;
}
