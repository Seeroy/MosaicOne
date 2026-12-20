import type { Locale } from "@mosaic/i18n";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { sendDraft } from "./drafts.ts";
import { errorAlert } from "./errors.ts";
import type { BotLinks } from "./links.ts";
import type { DraftPort } from "./ports/drafts.ts";
import type { ModuleCommandGroup, ModuleCommandPort } from "./ports/notifications.ts";
import { botTexts } from "./texts.ts";

/** The commands of the core: no module takes them over */
const RESERVED = new Set([
  "start",
  "help",
  "new",
  "main",
  "auto",
  "fresh",
  "stop",
  "memory",
  "usage",
]);

const COMMAND = /^\/([a-z0-9_]{1,64})(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/;

// what Telegram accepts in a menu; a longer name still works when typed
const LISTABLE = /^[a-z0-9_]{1,32}$/;

export function moduleMenu(
  port: ModuleCommandPort,
  locale: Locale,
): Array<{ command: string; description: string }> {
  return port
    .menu()
    .filter(({ command }) => LISTABLE.test(command) && !RESERVED.has(command))
    .map(({ command, description }) => ({
      command,
      description: (locale === "en" ? description.en : description.ru).slice(0, 256),
    }));
}

// what the hint of the core lists itself
const IN_HINT = new Set([...RESERVED, "note", "task", "remind", "cal"]);

const MESSAGE_LIMIT = 4000;

/** whether the core answers this command itself, so no module is offered it on any channel */
export const takenByCore = (command: string): boolean => IN_HINT.has(command);

/** The hint of the core followed by the commands of the modules, cut between modules into messages */
export function helpMessages(
  hint: string,
  groups: readonly ModuleCommandGroup[],
  locale: Locale,
): string[] {
  const blocks = groups.flatMap(({ name, commands }) => {
    const lines = commands
      .filter(({ command }) => !IN_HINT.has(command))
      .map(({ command, description }) => `/${command} - ${description[locale]}`);
    return lines.length === 0 ? [] : [[name[locale], ...lines].join("\n")];
  });
  const messages = [hint];
  for (const block of blocks) {
    const joined = `${messages.at(-1)}\n\n${block}`;
    if (joined.length <= MESSAGE_LIMIT) messages[messages.length - 1] = joined;
    else messages.push(block);
  }
  return messages;
}

/** Commands the core does not know are offered to the modules; what none of them takes stays a message */
export function registerModuleCommands(
  bot: Composer<Context>,
  port: ModuleCommandPort,
  options: BotLinks & { locale: Locale; drafts?: DraftPort | undefined },
): void {
  const texts = botTexts(options.locale);
  bot.on("message:text", async (ctx, next) => {
    const match = COMMAND.exec(ctx.message.text);
    const command = match?.[1];
    if (!command || RESERVED.has(command)) return next();
    const result = await port.run(BigInt(ctx.from.id), command, match[2]?.trim() ?? "");
    if (result === null) return next();
    switch (result.outcome) {
      case "reply":
        await ctx.reply(result.text);
        return;
      case "done": {
        const keyboard =
          result.undoId === undefined
            ? undefined
            : new InlineKeyboard().text(texts.notification.undo, `nu:${result.undoId}`);
        await ctx.reply(texts.notification.done, keyboard && { reply_markup: keyboard });
        return;
      }
      case "confirm":
        await sendDraft(ctx.api, ctx.chat.id, result.card, options.locale, options, options.drafts);
        return;
      case "failed":
        await ctx.reply(errorAlert(options.locale, result.code, {}, result.words));
        return;
      default:
        result satisfies never;
    }
  });
}
