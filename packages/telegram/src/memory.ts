import type { Locale } from "@mosaic/i18n";
import { renderRich, type UiNode } from "@mosaic/renderer";
import { type Composer, type Context, InlineKeyboard } from "grammy";
import { type BotLinks, resolveLinks, screenButton } from "./links.ts";
import { markdownToHtml } from "./markdown.ts";
import type { MemoryOverview, MemoryPort } from "./ports/memory.ts";
import { botTexts, format } from "./texts.ts";

export interface MemoryCommandOptions extends BotLinks {
  locale?: Locale | undefined;
}

/** more would not fit one message */
const MAX_FILES = 30;

// a path is written by the agent or a module: it must not turn into formatting of the bot's own message
const flat = (value: string): string => value.replace(/[*_`|[\]]/g, " ");

export function memoryMessage(overview: MemoryOverview, locale: Locale): string {
  const texts = botTexts(locale).memory;
  const when = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: overview.timeZone,
  });
  const children: UiNode[] = [];
  if (overview.files.length === 0) children.push({ type: "text", text: texts.empty });
  else
    children.push({
      type: "list",
      items: overview.files.slice(0, MAX_FILES).map((file) => ({
        type: "row" as const,
        title: flat(file.path),
        meta: [
          format(texts.size, { count: String(file.size) }),
          ...(file.alwaysInContext ? [texts.inContext] : []),
        ].join(" · "),
      })),
    });
  const more = overview.files.length - MAX_FILES;
  if (more > 0) children.push({ type: "text", text: format(texts.more, { count: String(more) }) });
  if (overview.changes.length > 0)
    children.push({
      type: "section",
      title: texts.recent,
      children: [
        {
          type: "list",
          items: overview.changes.map((change) => ({
            type: "row" as const,
            title: flat(change.path),
            meta: [
              when.format(change.createdAt),
              change.removed ? texts.removed : texts.author[change.author],
            ].join(" · "),
          })),
        },
      ],
    });
  return renderRich({ type: "card", title: texts.title, children }).markdown;
}

/** `/memory`: the files of the memory and what changed in them lately */
export function registerMemory(
  bot: Composer<Context>,
  port: MemoryPort,
  options: MemoryCommandOptions,
): void {
  const locale = options.locale ?? "ru";
  bot.command("memory", async (ctx) => {
    // the memory is about the owner, so it is never posted into a group
    if (ctx.chat.type !== "private" || !ctx.from) return;
    const overview = await port.overview(BigInt(ctx.from.id));
    if (overview === null) return;
    const keyboard = new InlineKeyboard();
    const opens = screenButton(
      keyboard,
      botTexts(locale).memory.open,
      "/memory",
      await resolveLinks(options),
    );
    await ctx.reply(markdownToHtml(memoryMessage(overview, locale)), {
      parse_mode: "HTML",
      ...(opens && { reply_markup: keyboard }),
    });
  });
}
