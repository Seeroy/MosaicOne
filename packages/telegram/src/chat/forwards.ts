import { type Composer, type Context, InlineKeyboard } from "grammy";
import { showCapture } from "../capture.ts";
import { errorMarkdown } from "../errors.ts";
import { marked } from "../marks.ts";
import type { ForwardAction, ForwardedItem, ForwardPort } from "../ports/forwards.ts";
import { ChatTransport } from "../transport.ts";
import { fetchForward, readForward } from "./forward-delivery.ts";
import { forwardedItem } from "./forwarded.ts";
import type { ChatScope } from "./scope.ts";

const CODES = { note: "n", task: "t", read: "r" } as const satisfies Record<ForwardAction, string>;
const ACTION_OF: Record<string, ForwardAction> = { n: "note", t: "task", r: "read" };
const CHOOSE = /^fw:([ntr]):([A-Za-z0-9_-]{16})$/;
const WAIT_MS = 1200;
/** Telegram stamps a comment and the messages forwarded with it with the same second */
const TOGETHER_SECONDS = 1;

/** A message forwarded without a comment is not read by anything until the owner says what to do */
export function registerChatForwards(bot: Composer<Context>, scope: ChatScope): void {
  const { state, texts } = scope;
  const port = scope.options.forwards;
  if (!port) return;

  /** Asks what to do with what has arrived */
  async function offer(
    forwards: ForwardPort,
    ctx: Context,
    items: readonly ForwardedItem[],
  ): Promise<void> {
    if (!ctx.chat || !ctx.from) return;
    const telegramId = BigInt(ctx.from.id);
    const offered = await forwards.offer(telegramId, items);
    if (offered === null) {
      const fetched = await fetchForward(scope, ctx, items);
      if (fetched) await readForward(scope, ctx, telegramId, fetched);
      return;
    }
    const keyboard = new InlineKeyboard();
    const labels = {
      note: texts.capture.note,
      task: texts.capture.task,
      read: texts.forward.read,
    } satisfies Record<ForwardAction, string>;
    for (const action of offered.actions)
      keyboard.text(labels[action], `fw:${CODES[action]}:${offered.token}`);
    await new ChatTransport(ctx.api, ctx.chat.id).send(
      marked("question", texts.forward.offer),
      keyboard,
      Math.min(...items.map((item) => item.messageId)),
    );
  }

  bot.on("message", async (ctx, next) => {
    const message = ctx.message;
    if (ctx.chat.type !== "private") return next();
    const key = `${ctx.chat.id}:${message.is_topic_message ? message.message_thread_id : 0}`;
    if (message.forward_origin === undefined) {
      state.wrote.set(key, message.date);
      return next();
    }
    const item = forwardedItem(message);
    const waiting = state.forwards.get(key);
    const commented = message.date - (state.wrote.get(key) ?? 0) <= TOGETHER_SECONDS;
    if (!item || (!waiting && commented)) return next();
    if (waiting) clearTimeout(waiting.timer);
    const items = [...(waiting?.items ?? []), item];
    const timer = setTimeout(() => {
      state.forwards.delete(key);
      scope.background(offer(port, ctx, items));
    }, scope.options.albumWaitMs ?? WAIT_MS);
    state.forwards.set(key, { items, timer });
  });

  bot.callbackQuery(CHOOSE, async (ctx) => {
    const [, code, token] = ctx.match;
    const action = code === undefined ? undefined : ACTION_OF[code];
    const chatId = ctx.chat?.id;
    const messageId = ctx.callbackQuery.message?.message_id;
    if (!action || !token || chatId === undefined || messageId === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    // taken, not read: two presses must not act twice
    const items = await port.take(telegramId, token);
    if (items === null) {
      await ctx.answerCallbackQuery({ text: texts.forward.gone, show_alert: true });
      await ctx.editMessageReplyMarkup();
      return;
    }
    // answered at once: downloading the files may take longer than Telegram waits for the button
    await ctx.answerCallbackQuery();
    let done = false;
    try {
      const fetched = await fetchForward(scope, ctx, items);
      if (!fetched) return;
      if (action === "read") {
        done = await readForward(scope, ctx, telegramId, fetched);
        if (done) await ctx.editMessageReplyMarkup();
        return;
      }
      const outcome = await port.save(telegramId, action, fetched);
      done = outcome.kind === "saved";
      if (done) await showCapture(ctx.api, chatId, messageId, scope.locale, outcome);
      else if (outcome.kind === "rejected")
        await new ChatTransport(ctx.api, chatId).send(errorMarkdown(scope.locale, outcome.code));
    } finally {
      if (!done) await port.restore(telegramId, token, items);
    }
  });
}
