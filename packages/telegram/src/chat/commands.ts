import type { Composer, Context } from "grammy";
import { registerConfirmation } from "../confirmation.ts";
import { marked } from "../marks.ts";
import { helpMessages } from "../module-commands.ts";
import { settleMessage } from "../settle.ts";
import { registerUsageLine } from "../usage-line.ts";
import { rejoinKeyboard } from "./outcomes.ts";
import type { ChatScope } from "./scope.ts";

const REJOIN_CALLBACK = /^pr:([0-9a-f-]{36})$/;

export function registerChatCommands(bot: Composer<Context>, scope: ChatScope): void {
  const { chat, texts } = scope;

  bot.command("help", async (ctx) => {
    const groups = await scope.options.moduleCommands?.helpFor(BigInt(ctx.from?.id ?? 0));
    for (const message of helpMessages(texts.help, groups ?? [], scope.locale))
      await ctx.reply(message);
  });

  const inProjectTopic = async (ctx: Context): Promise<boolean> =>
    (await chat.inProjectTopic?.(BigInt(ctx.from?.id ?? 0))) ?? false;

  bot.command("new", async (ctx) => {
    await chat.switchChat(BigInt(ctx.from?.id ?? 0), "new");
    await ctx.reply((await inProjectTopic(ctx)) ? texts.topic.newChat : texts.newChat);
  });

  bot.command("main", async (ctx) => {
    if (await inProjectTopic(ctx)) {
      await ctx.reply(texts.topic.noMain);
      return;
    }
    await chat.switchChat(BigInt(ctx.from?.id ?? 0), "main");
    await ctx.reply(texts.backToMain);
  });

  registerConfirmation(bot, chat, scope.options.locale);
  registerUsageLine(bot, chat, scope.options.locale);

  bot.command("fresh", async (ctx) => {
    if (await inProjectTopic(ctx)) {
      await ctx.reply(texts.topic.noMain);
      return;
    }
    const fresh = await chat.startFresh(BigInt(ctx.from?.id ?? 0));
    switch (fresh.kind) {
      case "started":
        await ctx.reply(texts.part.started, { reply_markup: rejoinKeyboard(scope, fresh.partId) });
        return;
      case "already":
        await ctx.reply(texts.part.already);
        return;
      case "busy":
        await ctx.reply(texts.busy);
        return;
      default:
        fresh satisfies never;
    }
  });

  bot.callbackQuery(REJOIN_CALLBACK, async (ctx) => {
    const [, partId] = ctx.match;
    if (!partId) return;
    const outcome = await chat.rejoinPart(BigInt(ctx.from.id), partId);
    await ctx.answerCallbackQuery();
    await settleMessage(
      ctx,
      outcome === "ok" ? marked("done", texts.part.rejoined) : marked("info", texts.part.gone),
    );
  });

  bot.command("stop", async (ctx) => {
    const stopped = await chat.stop(BigInt(ctx.from?.id ?? 0), null);
    await ctx.reply(stopped ? texts.stopped : texts.nothingToStop);
  });
}
