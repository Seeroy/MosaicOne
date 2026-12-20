import type { Composer, Context } from "grammy";
import { writtenByOwner } from "./bot/own-message.ts";
import { registerChatButtons } from "./chat/buttons.ts";
import { registerChatCommands } from "./chat/commands.ts";
import { registerChatEdits } from "./chat/edits.ts";
import { registerChatForwards } from "./chat/forwards.ts";
import { registerChatMessages } from "./chat/messages.ts";
import type { ChatChannelOptions } from "./chat/options.ts";
import { chatScope } from "./chat/scope.ts";

/** identity is always the verified sender of the update */
export function registerChat(bot: Composer<Context>, options: ChatChannelOptions): void {
  const scope = chatScope(options);
  // forwards first, so nothing reads somebody else's words as the owner's; messages last, as the catch-all
  registerChatForwards(bot, scope);
  // a command forwarded to the bot falls through to the forward handler
  registerChatCommands(bot.filter(writtenByOwner), scope);
  registerChatButtons(bot, scope);
  registerChatMessages(bot, scope);
  registerChatEdits(bot, scope);
}
