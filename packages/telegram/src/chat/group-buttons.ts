import type { Composer, Context } from "grammy";
import { errorAlert } from "../errors.ts";
import { type Mark, marked } from "../marks.ts";
import type { GroupDecision } from "../ports/chat.ts";
import { settleMessage } from "../settle.ts";
import { format } from "../texts.ts";
import { APPROVE_ALL_CALLBACK, ONE_BY_ONE_CALLBACK } from "./group-cards.ts";
import { syncWidgets } from "./outcomes.ts";
import { relay } from "./relay.ts";
import { cardTarget, sendArtifacts, sendCard } from "./replies.ts";
import type { ChatScope } from "./scope.ts";

function statusOf(scope: ChatScope, { results }: GroupDecision): string {
  const { card } = scope.texts;
  if (results.length === 0) return marked("info", card.gone);
  const done = results.filter((result) => result.outcome === "ok").length;
  const failed = results.flatMap((result) =>
    result.outcome === "error" || result.outcome === "refused"
      ? [
          `${result.title}: ${errorAlert(scope.locale, result.code ?? "ACTION_FAILED", result.params)}`,
        ]
      : [],
  );
  const mark: Mark = failed.length > 0 ? "failed" : "done";
  return [marked(mark, format(card.groupDone, { n: String(done) })), ...failed].join("\n");
}

export function registerGroupButtons(bot: Composer<Context>, scope: ChatScope): void {
  const { chat, texts } = scope;

  bot.callbackQuery(APPROVE_ALL_CALLBACK, async (ctx) => {
    const [, group] = ctx.match;
    const chatId = ctx.chat?.id;
    if (!group || chatId === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    // answered at once: several writes may take longer than Telegram waits for the button
    await ctx.answerCallbackQuery();
    const decision = await chat.decideGroup(telegramId, group);
    await settleMessage(ctx, statusOf(scope, decision));
    const made = new Set(decision.results.flatMap(({ artifactId }) => artifactId ?? []));
    await sendArtifacts(scope, ctx.api, chatId, telegramId, made);
    for (const result of decision.results) {
      if (result.outcome === "ok") await syncWidgets(scope, ctx, result.toolCallId);
      const { continuationRunId: runId, continuationQueued: queued } = result;
      if (runId !== null)
        scope.background(
          relay(scope, { api: ctx.api, chatId, telegramId, runId }, { queued: queued ?? false }),
        );
    }
  });

  bot.callbackQuery(ONE_BY_ONE_CALLBACK, async (ctx) => {
    const [, group] = ctx.match;
    const chatId = ctx.chat?.id;
    if (!group || chatId === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    const cards = await chat.groupCards(telegramId, group);
    if (cards.length === 0) {
      await ctx.answerCallbackQuery({ text: texts.card.gone, show_alert: true });
    } else await ctx.answerCallbackQuery();
    // one press: the cards that follow carry their own buttons
    await ctx.editMessageReplyMarkup();
    for (const call of cards) await sendCard(cardTarget(scope, ctx.api), chatId, telegramId, call);
  });
}
