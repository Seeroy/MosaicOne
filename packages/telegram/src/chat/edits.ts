import type { Composer, Context } from "grammy";
import { marked } from "../marks.ts";
import { relay } from "./relay.ts";
import type { ChatScope } from "./scope.ts";

/** An edit starts the answer anew while it is still being written, later it only gets a hint */
export function registerChatEdits(bot: Composer<Context>, scope: ChatScope): void {
  const { chat, texts } = scope;

  bot.on(["edited_message:text", "edited_message:caption"], async (ctx) => {
    const message = ctx.editedMessage;
    const text = message.text ?? message.caption ?? "";
    if (ctx.chat.type !== "private" || text.startsWith("/")) return;
    const telegramId = BigInt(ctx.from.id);
    const chatId = ctx.chat.id;
    const outcome = await chat.edit(telegramId, message.message_id, text);
    switch (outcome.kind) {
      case "unchanged":
      case "updated":
        return;
      case "restarted":
        // the stopped run ends first, so the new answer waits its turn without a word about it
        scope.background(
          relay(
            scope,
            { api: ctx.api, chatId, telegramId, runId: outcome.runId },
            { source: text, queued: true },
          ),
        );
        return;
      case "late":
        await ctx.api.sendMessage(chatId, marked("info", texts.editLate), {
          reply_parameters: { message_id: message.message_id, allow_sending_without_reply: true },
        });
        return;
      default:
        outcome satisfies never;
    }
  });
}
