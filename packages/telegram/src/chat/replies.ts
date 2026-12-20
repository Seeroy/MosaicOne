import { type Api, InputFile, InlineKeyboard } from "grammy";
import { sendArtifact } from "../artifacts.ts";
import { bold, listBlock, paragraph } from "../blocks.ts";
import { sendDraft } from "../drafts.ts";
import { marked } from "../marks.ts";
import type { ChatEvent } from "../ports/chat-events.ts";
import type { ChatPort } from "../ports/chat.ts";
import { ChatTransport } from "../transport.ts";
import { cardOf } from "./cards.ts";
import type { ChatScope, Texts } from "./scope.ts";

export type FinishedCall = Extract<ChatEvent, { type: "tool.finished" }>;
export type PendingCall = Extract<ChatEvent, { type: "tool.pending" }>;

/** What a synthesised answer is by its first bytes; providers make one of the three */
const voiceKind = (audio: Uint8Array): "ogg" | "wav" | "mp3" => {
  const head = String.fromCharCode(...audio.subarray(0, 4));
  if (head === "OggS") return "ogg";
  return head === "RIFF" ? "wav" : "mp3";
};

/** the words of a title never make a link of their own in a line of markdown */
export const unlinked = (title: string): string => title.replaceAll("](", "] (");

export interface CardTarget {
  api: Api;
  chat: Pick<ChatPort, "keepCard">;
  texts: Texts;
  webUrl: string | undefined;
  log(message: string): void;
}

export async function sendCard(
  target: CardTarget,
  chatId: number,
  telegramId: bigint,
  call: PendingCall,
): Promise<void> {
  const card = cardOf(call, target.texts, target.webUrl);
  const messageId = await new ChatTransport(target.api, chatId).card(card.content, card.keyboard);
  await target.chat
    .keepCard(telegramId, call.toolCallId, messageId)
    .catch((error: unknown) => target.log(`reply links were not kept: ${String(error)}`));
}

export const cardTarget = (scope: ChatScope, api: Api): CardTarget => ({
  api,
  chat: scope.chat,
  texts: scope.texts,
  webUrl: scope.options.webUrl,
  log: scope.log,
});

export async function sendUndo(
  scope: ChatScope,
  api: Api,
  chatId: number,
  title: string,
  toolCallId: string | null,
): Promise<number> {
  const line = marked("done", title);
  return new ChatTransport(api, chatId).card(
    { blocks: [paragraph(line)], markdown: unlinked(line) },
    new InlineKeyboard().text(scope.texts.undo, `un:${toolCallId}`),
  );
}

/** One list of what ran without a card (ADR-0047); a call with "Undo" has its own message */
export async function sendUnasked(
  scope: ChatScope,
  api: Api,
  chatId: number,
  calls: readonly FinishedCall[],
): Promise<number> {
  const { confirmation } = scope.texts;
  const lines = calls.map((call) =>
    call.ok ? call.title : `${call.title} (${confirmation.failed})`,
  );
  const head = marked("done", confirmation.done);
  return new ChatTransport(api, chatId).card({
    blocks: [paragraph(bold(head)), ...listBlock(lines)],
    markdown: [head, ...lines.map((line) => `- ${unlinked(line)}`)].join("\n"),
  });
}

/** The cards the run replaced lose their buttons; a module draft it changed is shown anew */
export async function showReplaced(
  scope: ChatScope,
  api: Api,
  chatId: number,
  telegramId: bigint,
  runId: string,
): Promise<void> {
  const { stale, draft } = await scope.chat.replacedBy(telegramId, runId);
  for (const messageId of stale)
    await api
      .editMessageReplyMarkup(chatId, messageId)
      .catch((error: unknown) => scope.log(`old buttons were not removed: ${String(error)}`));
  if (draft) await sendDraft(api, chatId, draft, scope.locale, scope.options, scope.options.drafts);
}

/** The ids of the messages the artifacts took; one that cannot be sent does not hold back the rest */
export async function sendArtifacts(
  scope: ChatScope,
  api: Api,
  chatId: number,
  telegramId: bigint,
  artifactIds: Iterable<string>,
): Promise<number[]> {
  const sent: number[] = [];
  for (const artifactId of artifactIds) {
    try {
      const messageId = await sendArtifact(
        { api, chatId, locale: scope.locale, links: scope.options },
        await scope.chat.artifact(telegramId, artifactId),
      );
      if (messageId !== null) sent.push(messageId);
    } catch (error: unknown) {
      scope.log(`artifact ${artifactId} was not sent: ${String(error)}`);
    }
  }
  return sent;
}

export async function sayAloud(
  scope: ChatScope,
  api: Api,
  chatId: number,
  telegramId: bigint,
  runId: string,
): Promise<void> {
  const reply = await scope.chat.voiceReply(telegramId, runId);
  if (reply === null) return;
  if (reply.kind === "failed") {
    await new ChatTransport(api, chatId).send(scope.explain(reply.code));
    return;
  }
  const caption = reply.summarized ? { caption: scope.texts.voiceSummary } : {};
  const kind = voiceKind(reply.audio);
  const file = new InputFile(reply.audio, `answer.${kind}`);
  // Telegram takes Ogg Opus and MP3 as a voice message, WAV only as a file
  if (kind === "wav") await api.sendDocument(chatId, file, caption);
  else await api.sendVoice(chatId, file, caption);
}
