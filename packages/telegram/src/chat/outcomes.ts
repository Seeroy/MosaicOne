import { type Context, InlineKeyboard } from "grammy";
import { askOverLimit } from "../over-limit.ts";
import { sendCapture, offerCapture } from "../capture.ts";
import { deletionKeyboard } from "../deletion.ts";
import { errorAlert } from "../errors.ts";
import { resolveLinks, screenButton } from "../links.ts";
import { marked } from "../marks.ts";
import type { PressResult } from "../ports/chat-events.ts";
import type { DecisionResult, MediaOutcome } from "../ports/chat.ts";
import { settleMessage } from "../settle.ts";
import { format } from "../texts.ts";
import { ChatTransport } from "../transport.ts";
import { presentView, redrawMessage, redrawWidgets } from "../views.ts";
import { relay } from "./relay.ts";
import { cardTarget, sendArtifacts, sendCard, sendUndo } from "./replies.ts";
import type { ChatScope } from "./scope.ts";

/** the call a pressed confirmation button decided */
const DECIDED_CALL = /^(?:dc:[yn]|dx):([0-9a-f-]{36})$/;

export const rejoinKeyboard = (scope: ChatScope, partId: string): InlineKeyboard =>
  new InlineKeyboard().text(scope.texts.part.rejoin, `pr:${partId}`);

/** same refusals for text, files, voice and ask buttons */
export async function afterRun(
  scope: ChatScope,
  ctx: Context,
  chatId: number,
  telegramId: bigint,
  outcome: MediaOutcome,
  context: { source?: string } = {},
): Promise<void> {
  const { texts, locale } = scope;
  const say = (text: string) => ctx.api.sendMessage(chatId, text);
  const echo = async (transcript: string | undefined): Promise<void> => {
    if (transcript !== undefined) await say(format(texts.heard, { text: transcript }));
  };
  switch (outcome.kind) {
    case "no_ai":
      await echo(outcome.transcript);
      await offerCapture(ctx.api, chatId, locale, outcome);
      return;
    case "over_limit":
      await echo(outcome.transcript);
      await askOverLimit(ctx.api, chatId, locale, outcome);
      return;
    case "captured":
      await say(texts.capture.voiceSaved);
      // a reply to the voice message, so the recording is one tap from its note
      await sendCapture(ctx.api, chatId, locale, outcome.outcome, ctx.message?.message_id);
      return;
    case "busy":
      await say(texts.busy);
      return;
    case "no_voice":
      await say(texts.voiceNotSet);
      return;
    case "rejected":
      await new ChatTransport(ctx.api, chatId).send(scope.explain(outcome.code, outcome.params));
      return;
    case "started":
      await echo(outcome.transcript);
      // said once for a waiting run, further messages join it without a word
      if (outcome.queued && !scope.state.relayed.has(outcome.runId)) await say(texts.queued);
      if (outcome.freshPartId !== undefined)
        await ctx.api.sendMessage(chatId, texts.part.afterSilence, {
          reply_markup: rejoinKeyboard(scope, outcome.freshPartId),
        });
      scope.background(
        relay(
          scope,
          { api: ctx.api, chatId, telegramId, runId: outcome.runId },
          {
            source: context.source ?? outcome.transcript,
            messageId: ctx.message?.message_id,
            queued: outcome.queued,
          },
        ),
      );
      return;
    default:
      outcome satisfies never;
  }
}

/** What a press of a view button leaves in the chat, whether it came from a keyboard or from inside a widget */
export async function afterPress(
  scope: ChatScope,
  ctx: Context,
  chatId: number,
  telegramId: bigint,
  result: PressResult,
): Promise<string> {
  const { texts, options } = scope;
  const deps = scope.viewDeps(ctx.api);
  switch (result.kind) {
    case "done":
      if (result.refreshed) {
        const messageId = ctx.callbackQuery?.message?.message_id;
        if (messageId !== undefined)
          await redrawMessage(deps, chatId, messageId, telegramId, result.refreshed);
        await redrawWidgets(deps, telegramId, result.refreshed);
      }
      if (result.opened) await presentView(deps, chatId, telegramId, result.opened);
      if (result.undo)
        await sendUndo(scope, ctx.api, chatId, result.undo.title, result.undo.toolCallId);
      return texts.view.done;
    case "pending":
      await sendCard(cardTarget(scope, ctx.api), chatId, telegramId, result.card);
      return texts.view.pending;
    case "ask":
      await afterRun(scope, ctx, chatId, telegramId, result.run);
      return texts.view.asked;
    case "navigate": {
      const keyboard = new InlineKeyboard();
      if (screenButton(keyboard, texts.view.open, result.path, await resolveLinks(options)))
        await ctx.api.sendMessage(chatId, texts.view.open, { reply_markup: keyboard });
      else await ctx.api.sendMessage(chatId, `${options.webUrl ?? ""}${result.path}`);
      return texts.view.opened;
    }
    case "failed":
      return errorAlert(scope.locale, result.code);
    case "gone":
      return texts.view.gone;
    default:
      return result satisfies never;
  }
}

/** A card or an "Undo" that came from a view button changes the widgets that show the view */
export async function syncWidgets(
  scope: ChatScope,
  ctx: Context,
  toolCallId: string,
): Promise<void> {
  const telegramId = BigInt(ctx.from?.id ?? 0);
  const view = await scope.chat.viewBehind(telegramId, toolCallId);
  if (view) await redrawWidgets(scope.viewDeps(ctx.api), telegramId, view);
}

function outcomeText(scope: ChatScope, result: DecisionResult, approve: boolean): string {
  const { card } = scope.texts;
  switch (result.outcome) {
    case "ok":
      return marked("done", approve ? card.confirmed : card.answered);
    case "declined":
      return marked("declined", card.declined);
    case "error":
      return marked("failed", errorAlert(scope.locale, result.code ?? "ACTION_FAILED"));
    case "gone":
    case "unarmed":
      return marked("info", card.gone);
    case "refused":
      return marked("failed", errorAlert(scope.locale, result.code ?? "INTERNAL", result.params));
    default:
      return result.outcome satisfies never;
  }
}

export async function applyDecision(
  scope: ChatScope,
  ctx: Context,
  result: DecisionResult,
  approve: boolean,
): Promise<void> {
  const { texts, options } = scope;
  if (result.outcome === "unarmed") {
    // back to the first buttons, the deletion still waits
    await ctx.answerCallbackQuery({ text: texts.card.unarmed, show_alert: true });
    const toolCallId = ctx.callbackQuery?.data?.slice(-36);
    if (toolCallId)
      await ctx.editMessageReplyMarkup({
        reply_markup: deletionKeyboard(texts.card, toolCallId, options.webUrl),
      });
    return;
  }
  if (result.outcome === "refused") {
    // the card keeps its buttons: the same press works once the reason is gone
    const text = errorAlert(scope.locale, result.code ?? "INTERNAL", result.params);
    await ctx.answerCallbackQuery({ text, show_alert: true });
    return;
  }
  await ctx.answerCallbackQuery();
  await settleMessage(ctx, outcomeText(scope, result, approve));
  if (result.outcome === "error" && ctx.chat)
    await new ChatTransport(ctx.api, ctx.chat.id).send(
      scope.explain(result.code ?? "ACTION_FAILED"),
    );
  const decided = DECIDED_CALL.exec(ctx.callbackQuery?.data ?? "")?.[1];
  if (result.outcome === "ok" && decided !== undefined) await syncWidgets(scope, ctx, decided);
  const chatId = ctx.chat?.id;
  const telegramId = ctx.from?.id;
  if (result.artifactId !== undefined && chatId !== undefined && telegramId !== undefined)
    await sendArtifacts(scope, ctx.api, chatId, BigInt(telegramId), [result.artifactId]);
  const { continuationRunId } = result;
  if (continuationRunId !== null && chatId !== undefined && telegramId !== undefined) {
    scope.background(
      relay(
        scope,
        { api: ctx.api, chatId, telegramId: BigInt(telegramId), runId: continuationRunId },
        { queued: result.continuationQueued },
      ),
    );
  }
}
