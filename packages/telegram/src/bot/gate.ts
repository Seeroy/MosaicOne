import { DEFAULT_LOCALE, type Locale } from "@mosaic/i18n";
import type { Context, MiddlewareFn } from "grammy";
import { errorAlert, errorMarkdown } from "../errors.ts";
import { ChatTransport } from "../transport.ts";
import { answerNewcomer } from "./join.ts";
import type { BotOptions } from "./options.ts";

/** An unknown sender gets silence, not even a "you are not allowed"; only an invitation is answered */
export const knownSendersOnly =
  (options: BotOptions): MiddlewareFn<Context> =>
  async (ctx, next) => {
    // the stop of a draft names no sender: in a private chat the chat is the person
    const stopped = ctx.update.stopped_message_generation;
    const from =
      ctx.from ??
      (stopped?.chat.type === "private" ? { id: stopped.chat.id, is_bot: false } : undefined);
    if (!from || from.is_bot) return;
    if (!(await options.directory.isKnownUser(BigInt(from.id)))) {
      if (ctx.from)
        await options.directory.noteStranger?.({
          telegramId: BigInt(ctx.from.id),
          username: ctx.from.username ?? null,
          name: [ctx.from.first_name, ctx.from.last_name].filter(Boolean).join(" "),
        });
      if (options.join) await answerNewcomer(ctx, options, options.join);
      return;
    }
    // anybody can add the bot to a group, and what a command answers with is the owner's alone
    if (ctx.chat && ctx.chat.type !== "private") return;
    if (ctx.from) {
      options.directory.seen?.({
        telegramId: BigInt(ctx.from.id),
        firstName: ctx.from.first_name,
        lastName: ctx.from.last_name ?? null,
        username: ctx.from.username ?? null,
      });
    }
    if (options.updates && !(await options.updates.claim(ctx.update.update_id))) return;
    // blocking and unblocking come as a change of the bot's membership, anything else proves it can write
    const membership = ctx.myChatMember;
    await options.directory.reach?.(
      BigInt(from.id),
      membership?.new_chat_member.status === "kicked",
    );
    if (membership) return;
    // stopping an answer is never refused
    if (!stopped && (await turnedAway(ctx, options, BigInt(from.id)))) return;
    await next();
  };

/** An account over its messages a minute is told once, further updates of that minute get silence */
async function turnedAway(ctx: Context, options: BotOptions, telegramId: bigint): Promise<boolean> {
  const refused = await options.directory.admit?.(telegramId);
  if (!refused) return false;
  const locale =
    (await options.directory.localeOf?.(telegramId)) ?? options.locale ?? DEFAULT_LOCALE;
  const params = { limit: refused.limit, retryAfterSeconds: refused.retryAfterSeconds };
  if (ctx.callbackQuery) {
    const text = errorAlert(locale, "RATE_LIMITED", params);
    await ctx.answerCallbackQuery({ text, show_alert: true });
  } else if (refused.first && ctx.chat) {
    await new ChatTransport(ctx.api, ctx.chat.id).send(
      errorMarkdown(locale, "RATE_LIMITED", params),
    );
  }
  return true;
}

/** the update is already claimed, so a thrown handler must not leave the owner with silence */
export const reportFailures =
  (options: BotOptions, localeOf: (telegramId: bigint) => Promise<Locale>): MiddlewareFn<Context> =>
  async (ctx, next) => {
    try {
      await next();
    } catch (error: unknown) {
      // a limit of the account is no fault of the bot: it is named and not recorded as one
      const refusal = options.refusalOf?.(error) ?? null;
      options.log?.(`update failed: ${error instanceof Error ? error.message : String(error)}`);
      if (!refusal) options.onError?.(error);
      // otherwise the pressed button spins until Telegram gives up
      if (ctx.callbackQuery) await ctx.answerCallbackQuery().catch(() => undefined);
      const chatId = ctx.chat?.id;
      if (chatId === undefined || !ctx.from) return;
      const locale = await localeOf(BigInt(ctx.from.id));
      await new ChatTransport(ctx.api, chatId)
        .send(errorMarkdown(locale, refusal?.code ?? "INTERNAL", refusal?.params))
        .catch(() => undefined);
    }
  };
