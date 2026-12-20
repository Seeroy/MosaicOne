import { type Composer, type Context, InlineKeyboard } from "grammy";
import { sendCapture } from "../capture.ts";
import { registerChatFiles } from "./files.ts";
import { followReply, originOf } from "./incoming.ts";
import { afterRun } from "./outcomes.ts";
import type { ChatScope } from "./scope.ts";
import { registerChatSpeech } from "./speech.ts";

export function registerChatMessages(bot: Composer<Context>, scope: ChatScope): void {
  const { chat, texts } = scope;

  bot.on("message:text", async (ctx) => {
    if (ctx.chat.type !== "private") return;
    if (ctx.message.text.startsWith("/")) {
      await ctx.reply(texts.unknownCommand);
      return;
    }
    const telegramId = BigInt(ctx.from.id);
    // a reminder that asked "when" takes the next words as the answer
    const dated = await scope.options.capture?.dated(telegramId, ctx.message.text);
    if (dated?.kind === "unread") {
      await ctx.reply(texts.capture.unread, {
        reply_markup: new InlineKeyboard().text(texts.capture.cancel, `cx:${dated.token}`),
      });
      return;
    }
    if (dated) {
      await sendCapture(ctx.api, ctx.chat.id, scope.locale, dated);
      return;
    }
    await followReply(scope, ctx);
    // the update is answered now; the run streams in the background, or Telegram would redeliver it
    const origin = originOf(ctx.message);
    await afterRun(
      scope,
      ctx,
      ctx.chat.id,
      telegramId,
      await chat.send(telegramId, ctx.message.text, origin),
      { source: ctx.message.text },
    );
  });

  registerChatFiles(bot, scope);
  registerChatSpeech(bot, scope);

  // renaming or closing a topic is not something said to the assistant
  bot.on(
    [
      "message:forum_topic_created",
      "message:forum_topic_edited",
      "message:forum_topic_closed",
      "message:forum_topic_reopened",
    ],
    () => undefined,
  );

  bot.on("message", async (ctx) => {
    if (ctx.chat.type === "private") await ctx.reply(texts.onlyText);
  });
}
