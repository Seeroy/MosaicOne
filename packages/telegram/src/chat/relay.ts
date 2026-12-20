import { appLinksIn } from "@mosaic/renderer";
import { type Api, InlineKeyboard } from "grammy";
import { offerCapture } from "../capture.ts";
import { errorButton } from "../errors.ts";
import { resolveLinks, screenButton } from "../links.ts";
import { marked } from "../marks.ts";
import { format } from "../texts.ts";
import { withUsageLine } from "../usage-line.ts";
import { presentView } from "../views.ts";
import { sendCards } from "./group-cards.ts";
import {
  cardTarget,
  sayAloud,
  sendArtifacts,
  sendUnasked,
  sendUndo,
  showReplaced,
} from "./replies.ts";
import { openReply, type ReplyStream } from "./reply-stream.ts";
import { followRun, type RunTrace, waitForTurn } from "./run-trace.ts";
import type { ChatScope } from "./scope.ts";

interface Relayed {
  api: Api;
  chatId: number;
  telegramId: bigint;
  runId: string;
}

const answerOf = ({ done, partial }: RunTrace): string =>
  (done?.messageText ?? "").trim() || partial.trim();

const hasFailed = ({ done }: RunTrace): boolean =>
  done?.status === "failed" || done?.status === "interrupted";

async function finalText(scope: ChatScope, run: Relayed, trace: RunTrace): Promise<string> {
  const { texts } = scope;
  const { done } = trace;
  const answer = answerOf(trace);
  let text: string;
  if (hasFailed(trace))
    text = [answer, scope.explain(done?.error?.code, done?.error?.params)]
      .filter(Boolean)
      .join("\n\n");
  else if (done?.status === "stopped")
    text = [answer, marked("stopped", texts.stopped)].filter(Boolean).join("\n\n");
  else if (answer !== "") text = answer;
  else
    text =
      trace.pending.length > 0 ? marked("working", texts.awaiting) : marked("info", texts.noAnswer);
  const level = await scope.chat.confirmationOfRun(run.telegramId, run.runId);
  if (level === "ask") return text;
  const mark = format(texts.confirmation.footer, { level: texts.confirmation.levels[level] });
  return `${text}\n\n_${mark}_`;
}

/** The answer with what it cost under it; read from what the run stored, so a restarted process tells the same */
async function withSpend(
  scope: ChatScope,
  run: Relayed,
  trace: RunTrace,
  text: string,
): Promise<string> {
  // an unfinished run has no total yet, a failed one is explained rather than priced
  if (trace.done === null || hasFailed(trace)) return text;
  try {
    const spend = await scope.chat.spendOfRun(run.telegramId, run.runId);
    return spend === null ? text : withUsageLine(text, spend, scope.locale);
  } catch (error: unknown) {
    scope.log(`the usage of a run was not read: ${String(error)}`);
    return text;
  }
}

const keepMessages = (scope: ChatScope, run: Relayed, ids: readonly number[]): Promise<void> =>
  scope.chat
    .keepRunMessages(run.telegramId, run.runId, ids)
    .catch((error: unknown) => scope.log(`reply links were not kept: ${String(error)}`));

/** The views, the files, the "Undo" messages and the cards that go under the answer */
async function sendLeftovers(scope: ChatScope, run: Relayed, trace: RunTrace): Promise<void> {
  const { api, chatId, telegramId, runId } = run;
  // a question of the hub waits until everything the run left is in the chat (ADR-0064)
  try {
    for (const view of trace.views)
      await presentView(scope.viewDeps(api), chatId, telegramId, view);
    const after = await sendArtifacts(scope, api, chatId, telegramId, trace.artifacts);
    for (const call of trace.undoable) {
      after.push(await sendUndo(scope, api, chatId, call.title, call.toolCallId));
    }
    if (trace.unasked.length > 0) after.push(await sendUnasked(scope, api, chatId, trace.unasked));
    if (after.length > 0) await keepMessages(scope, run, after);
    await showReplaced(scope, api, chatId, telegramId, runId).catch((error: unknown) =>
      scope.log(`a replaced card was not redrawn: ${String(error)}`),
    );
    await sendCards(cardTarget(scope, api), chatId, telegramId, trace.pending);
  } finally {
    if (trace.done)
      await scope.chat
        .runEnded(telegramId, runId)
        .catch((error: unknown) => scope.log(`the end of a run was not noted: ${String(error)}`));
  }
}

// more would bury the answer under its buttons, the rest stay words in the text
const MAX_LINK_BUTTONS = 6;
const LINK_LABEL_CHARS = 40;

const hasButtons = (keyboard: InlineKeyboard): boolean =>
  keyboard.inline_keyboard.some((row) => row.length > 0);

/** a new row only after a full one, Telegram refuses empty rows */
const nextRow = (keyboard: InlineKeyboard): InlineKeyboard =>
  (keyboard.inline_keyboard.at(-1)?.length ?? 0) > 0 ? keyboard.row() : keyboard;

const buttonLabel = (label: string): string =>
  label.length > LINK_LABEL_CHARS ? `${label.slice(0, LINK_LABEL_CHARS - 3)}...` : label;

/** Buttons for linked records, "Regenerate" under an answer that changed nothing, the action of a failure */
async function addAnswerButtons(
  scope: ChatScope,
  run: Relayed,
  trace: RunTrace,
  stream: ReplyStream,
): Promise<void> {
  const { done } = trace;
  const failed = hasFailed(trace);
  const quiet =
    done?.status === "completed" && trace.undoable.length === 0 && trace.pending.length === 0;
  const lastId = stream.lastId();
  const records = appLinksIn(answerOf(trace)).slice(0, MAX_LINK_BUTTONS);
  if (!(quiet || failed || records.length > 0) || lastId === null) return;
  const { texts } = scope;
  const links = await resolveLinks(scope.options);
  const keyboard = new InlineKeyboard();
  for (const { label, path } of records)
    screenButton(nextRow(keyboard), buttonLabel(label), path, links);
  if ((quiet || failed) && (await scope.chat.canRegenerate(run.telegramId, run.runId)))
    nextRow(keyboard).text(
      done?.status === "interrupted" ? texts.again : texts.regenerate,
      `rg:${run.runId}`,
    );
  if (failed && done?.error) errorButton(nextRow(keyboard), scope.locale, done.error.code, links);
  if (hasButtons(keyboard))
    await run.api.editMessageReplyMarkup(run.chatId, lastId, { reply_markup: keyboard });
}

interface Asked {
  /** the owner's words, offered for saving when no model answers them */
  source?: string | undefined;
  /** the message of the owner that started the run */
  messageId?: number | undefined;
  /** an earlier run of the conversation is going, nothing is shown before this one starts */
  queued?: boolean | undefined;
  /** the message an earlier process was editing the answer into */
  placeholder?: number | undefined;
}

/** One run, start to end: the placeholder, the stream, then what the run left for the owner to do */
export async function relay(scope: ChatScope, run: Relayed, asked: Asked = {}): Promise<void> {
  const { relayed } = scope.state;
  // a message collected into a run that is told already only joins its exchange
  if (relayed.has(run.runId)) {
    if (asked.messageId !== undefined) await keepMessages(scope, run, [asked.messageId]);
    return;
  }
  relayed.add(run.runId);
  try {
    // noted before anything is awaited: from here a restart of the process does not lose the answer
    await scope.chat.expectRun(run.telegramId, run.runId);
    if (asked.messageId !== undefined) await keepMessages(scope, run, [asked.messageId]);
    if (asked.queued && !(await waitForTurn(scope, run.telegramId, run.runId))) {
      await scope.chat.releaseRun(run.telegramId, run.runId);
      return;
    }
    await tell(scope, run, asked);
  } finally {
    relayed.delete(run.runId);
  }
}

async function tell(scope: ChatScope, run: Relayed, asked: Asked): Promise<void> {
  const { api, chatId, telegramId, runId } = run;
  const stream = await openReply(scope, run, {
    askedId: asked.messageId,
    placeholder: asked.placeholder,
  });
  const trace = await followRun(scope, stream, telegramId, runId);
  await stream.finish(await withSpend(scope, run, trace, await finalText(scope, run, trace)));
  await keepMessages(scope, run, [...stream.said]);
  await sendLeftovers(scope, run, trace);
  const { done } = trace;
  const answer = answerOf(trace);
  const unread = done?.status === "failed" && answer === "" && done.error?.code.startsWith("AI_");
  const { capture } = scope.options;
  if (unread && asked.source !== undefined && asked.source !== "" && capture)
    await offerCapture(api, chatId, scope.locale, {
      reason: "failed",
      token: await capture.keep(telegramId, asked.source),
    });
  // after the text and the cards: making the audio takes a while and nothing should wait for it
  if (done?.status === "completed" && answer !== "")
    await sayAloud(scope, api, chatId, telegramId, runId).catch((error: unknown) =>
      scope.log(`voice reply failed: ${String(error)}`),
    );
  await addAnswerButtons(scope, run, trace, stream);
}
