import type { Context } from "grammy";
import { format } from "../texts.ts";
import type { ChatScope } from "./scope.ts";

/** Telegram drops the typing mark after five seconds */
const TYPING_EVERY_MS = 4_000;
const SLOW_AFTER_MS = 20_000;

const clock = (seconds: number): string => {
  const whole = Math.max(Math.round(seconds), 0);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** Says that a recording is being listened to for as long as `work` takes, then takes the words away */
export async function whileHearing<T>(
  scope: ChatScope,
  ctx: Context,
  seconds: number,
  work: () => Promise<T>,
): Promise<T> {
  const warn = (error: unknown): void => {
    scope.log(`voice status failed: ${error instanceof Error ? error.message : String(error)}`);
  };
  const typing = (): void => {
    ctx.replyWithChatAction("typing").catch(warn);
  };
  // a status that cannot be sent costs only the status, never the recording
  const status = await ctx
    .reply(format(scope.texts.hearing, { time: clock(seconds) }), { disable_notification: true })
    .catch(warn);
  typing();
  const beat = setInterval(typing, TYPING_EVERY_MS);
  let slow: Promise<unknown> = Promise.resolve();
  const late = setTimeout(() => {
    if (status && ctx.chat)
      slow = ctx.api
        .editMessageText(ctx.chat.id, status.message_id, scope.texts.stillHearing)
        .catch(warn);
  }, SLOW_AFTER_MS);
  try {
    return await work();
  } finally {
    clearInterval(beat);
    clearTimeout(late);
    await slow;
    if (status && ctx.chat) await ctx.api.deleteMessage(ctx.chat.id, status.message_id).catch(warn);
  }
}
