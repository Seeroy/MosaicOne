import type { Composer, Context } from "grammy";
import { registerDeletion } from "../deletion.ts";
import { errorAlert } from "../errors.ts";
import { homePinHandlers } from "../home-pin.ts";
import { type Mark, marked } from "../marks.ts";
import { OVER_LIMIT_CALLBACK } from "../over-limit.ts";
import { settleMessage } from "../settle.ts";
import { ACTION_CALLBACK, ACTION_TOKEN } from "../views.ts";
import { SUBMIT_CALLBACK, TOGGLE_CALLBACK, toggled } from "./cards.ts";
import { registerGroupButtons } from "./group-buttons.ts";
import { afterPress, afterRun, applyDecision, syncWidgets } from "./outcomes.ts";
import type { ChatScope } from "./scope.ts";

const STOP_CALLBACK = /^st:([0-9a-f-]{36})$/;
const DECIDE_CALLBACK = /^dc:([yn]):([0-9a-f-]{36})$/;
const ANSWER_CALLBACK = /^an:([0-9a-f-]{36}):(\d)$/;
const REGENERATE_CALLBACK = /^rg:([0-9a-f-]{36})$/;
const UNDO_CALLBACK = /^un:([0-9a-f-]{36})$/;

export function registerChatButtons(bot: Composer<Context>, scope: ChatScope): void {
  const { chat, texts, locale, log } = scope;

  bot.callbackQuery(STOP_CALLBACK, async (ctx) => {
    const [, runId] = ctx.match;
    if (!runId) return;
    await chat.stop(BigInt(ctx.from.id), runId);
    await ctx.answerCallbackQuery({ text: texts.stopped });
  });

  bot.callbackQuery(DECIDE_CALLBACK, async (ctx) => {
    const [, decision, toolCallId] = ctx.match;
    if (!toolCallId) return;
    const approve = decision === "y";
    const result = await chat.decide(BigInt(ctx.from.id), toolCallId, approve);
    await applyDecision(scope, ctx, result, approve);
  });

  registerDeletion(bot, {
    texts: texts.card,
    webUrl: scope.options.webUrl,
    arm: (telegramId, toolCallId) => chat.arm(telegramId, toolCallId),
    run: async (ctx, toolCallId) => {
      const telegramId = BigInt(ctx.from?.id ?? 0);
      const result = await chat.decide(telegramId, toolCallId, true, { second: true });
      await applyDecision(scope, ctx, result, true);
    },
    settle: (ctx, status) => settleMessage(ctx, marked("info", status)),
  });

  bot.callbackQuery(ANSWER_CALLBACK, async (ctx) => {
    const [, toolCallId, index] = ctx.match;
    if (!toolCallId || index === undefined) return;
    const result = await chat.answer(BigInt(ctx.from.id), toolCallId, [Number(index)]);
    await applyDecision(scope, ctx, result, true);
  });

  bot.callbackQuery(TOGGLE_CALLBACK, async (ctx) => {
    const [, toolCallId, mask, index] = ctx.match;
    const keyboard = ctx.callbackQuery.message?.reply_markup?.inline_keyboard;
    await ctx.answerCallbackQuery();
    if (!toolCallId || !keyboard) return;
    const next = Number(mask) ^ (1 << Number(index));
    await ctx.editMessageReplyMarkup({ reply_markup: toggled(keyboard, toolCallId, next) });
  });

  bot.callbackQuery(SUBMIT_CALLBACK, async (ctx) => {
    const [, toolCallId, mask] = ctx.match;
    if (!toolCallId) return;
    const chosen = Array.from({ length: 10 }, (_, index) => index).filter(
      (index) => (Number(mask) & (1 << index)) !== 0,
    );
    if (chosen.length === 0) {
      await ctx.answerCallbackQuery({ text: texts.card.chooseSomething, show_alert: true });
      return;
    }
    const result = await chat.answer(BigInt(ctx.from.id), toolCallId, chosen);
    await applyDecision(scope, ctx, result, true);
  });

  bot.callbackQuery(REGENERATE_CALLBACK, async (ctx) => {
    const [, runId] = ctx.match;
    const chatId = ctx.chat?.id;
    if (!runId || chatId === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    const outcome = await chat.regenerate(telegramId, runId);
    if (outcome.kind === "rejected") {
      await ctx.answerCallbackQuery({ text: texts.regenerateGone, show_alert: true });
    } else await ctx.answerCallbackQuery();
    // one press per answer: the new answer carries its own button
    if (outcome.kind !== "busy") await ctx.editMessageReplyMarkup();
    if (outcome.kind !== "rejected") await afterRun(scope, ctx, chatId, telegramId, outcome);
  });

  bot.callbackQuery(OVER_LIMIT_CALLBACK, async (ctx) => {
    const [, answer, token] = ctx.match;
    const chatId = ctx.chat?.id;
    if (!token || chatId === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    const outcome = await chat.confirmSpend(telegramId, token, answer === "y");
    if (outcome.kind === "gone") {
      await ctx.answerCallbackQuery({ text: texts.overLimit.gone, show_alert: true });
    } else await ctx.answerCallbackQuery();
    // one question, one answer
    await ctx.editMessageReplyMarkup();
    if (outcome.kind === "dropped")
      await ctx.api.sendMessage(chatId, marked("declined", texts.overLimit.dropped));
    else if (outcome.kind !== "gone") await afterRun(scope, ctx, chatId, telegramId, outcome);
  });

  bot.callbackQuery(ACTION_CALLBACK, async (ctx) => {
    const [, token] = ctx.match;
    const chatId = ctx.chat?.id;
    if (!token || chatId === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    const result = await chat.press(telegramId, token);
    const note = await afterPress(scope, ctx, chatId, telegramId, result);
    const alert = result.kind === "failed" || result.kind === "gone";
    await ctx.answerCallbackQuery({ text: note, show_alert: alert });
  });

  registerGroupButtons(bot, scope);

  homePinHandlers(bot, { chat, texts, locale });

  bot.on("widget_query", async (ctx) => {
    const query = ctx.widgetQuery;
    const telegramId = BigInt(query.from.id);
    // a widget shows what the bot answers, so an unknown token still gets an answer instead of a timeout
    let note = texts.view.gone;
    try {
      if (ACTION_TOKEN.test(query.data)) {
        const result = await chat.press(telegramId, query.data);
        note = await afterPress(scope, ctx, query.chat?.id ?? query.from.id, telegramId, result);
      }
    } catch (error: unknown) {
      log(`widget query failed: ${error instanceof Error ? error.message : String(error)}`);
      note = errorAlert(locale, "INTERNAL");
    }
    await ctx.api.answerWidgetQuery(query.id, { data: note });
  });

  bot.on("stopped_message_generation", async (ctx) => {
    const stopped = ctx.update.stopped_message_generation;
    const runId = scope.state.drafts.get(`${stopped.chat.id}:${stopped.draft_id}`);
    if (runId !== undefined) await chat.stop(BigInt(stopped.chat.id), runId);
  });

  bot.callbackQuery(UNDO_CALLBACK, async (ctx) => {
    const [, toolCallId] = ctx.match;
    if (!toolCallId) return;
    const outcome = await chat.undo(BigInt(ctx.from.id), toolCallId);
    await ctx.answerCallbackQuery();
    if (outcome === "ok") await syncWidgets(scope, ctx, toolCallId);
    const status: [Mark, string] =
      outcome === "ok"
        ? ["undone", texts.undone]
        : ["info", outcome === "expired" ? texts.undoExpired : texts.card.gone];
    await settleMessage(ctx, marked(...status));
  });
}
