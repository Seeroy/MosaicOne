import { type Api, GrammyError, InlineKeyboard } from "grammy";
import { LiveReply, type LiveTransport } from "../stream.ts";
import { ChatTransport, type DraftStream, RICH_LIMIT, startDraft } from "../transport.ts";
import type { ChatScope } from "./scope.ts";

/** Drafts are animated by the client, so they may be pushed more often than a message may be edited */
const DRAFT_INTERVAL_MS = 700;

export interface ReplyStream {
  live: LiveReply;
  draft: DraftStream | null;
  /** every message of the exchange, so that a reply to any of them continues its part of the conversation */
  said: Set<number>;
  /** the message the answer ends in, where "Regenerate" goes */
  lastId(): number | null;
  finish(markdown: string): Promise<void>;
}

interface Reply {
  api: Api;
  chatId: number;
  telegramId: bigint;
  runId: string;
}

interface Opening {
  /** the message of the owner that started the run */
  askedId?: number | undefined;
  /** the message an earlier process was editing the answer into */
  placeholder?: number | undefined;
}

/** The message an answer is written into: a draft where Telegram allows it, otherwise one edited message */
export async function openReply(
  scope: ChatScope,
  { api, chatId, telegramId, runId }: Reply,
  { askedId, placeholder }: Opening = {},
): Promise<ReplyStream> {
  const { chat, texts, log, state } = scope;
  const transport = new ChatTransport(api, chatId);
  const stop = (): InlineKeyboard => new InlineKeyboard().text(texts.stopButton, `st:${runId}`);
  let lastId: number | null = null;
  const said = new Set<number>(askedId === undefined ? [] : [askedId]);
  let taken = placeholder;
  let placed = false;
  /** false when the owner deleted it meanwhile, then a new message is sent */
  const takeOver = async (id: number, markdown: string): Promise<boolean> => {
    try {
      await transport.edit(id, markdown, stop());
      return true;
    } catch (error: unknown) {
      if (error instanceof GrammyError && error.error_code === 400) return false;
      throw error;
    }
  };
  const place = async (markdown: string): Promise<number> => {
    const old = taken;
    taken = undefined;
    const id =
      old !== undefined && (await takeOver(old, markdown))
        ? old
        : await transport.send(markdown, stop());
    said.add(id);
    // the first one is where a restarted process goes on
    if (!placed) {
      placed = true;
      await chat
        .runPlaced(telegramId, runId, id)
        .catch((error: unknown) => log(`the message of a run was not noted: ${String(error)}`));
    }
    return id;
  };
  const edited: LiveTransport = {
    // a part sent after the stream has no stop button: the run is over
    send: async (markdown, { stopButton }) => {
      if (stopButton) return place(markdown);
      const ids = await transport.answer(markdown);
      for (const id of ids) said.add(id);
      lastId = ids.at(-1) ?? lastId;
      return lastId ?? 0;
    },
    edit: async (id, markdown, { stopButton }) => {
      if (stopButton) return transport.edit(id, markdown, stop());
      const ids = await transport.replace(id, markdown);
      for (const sent of ids) said.add(sent);
      lastId ??= ids.at(-1) ?? id;
    },
  };
  // every bot may stream drafts since Bot API 9.5; a refusal falls back to editing one message
  const draft =
    placeholder === undefined
      ? await startDraft(api, chatId, texts.thinking, {
          log,
          thinking: texts.thinkingBlock,
          onSent: (id) => {
            lastId = id;
            said.add(id);
          },
        })
      : null;
  const draftKey = draft ? `${chatId}:${draft.draftId}` : null;
  if (draftKey) state.drafts.set(draftKey, runId);
  const live = await LiveReply.start(draft?.transport ?? edited, texts.thinking, {
    ...(draft && { intervalMs: DRAFT_INTERVAL_MS }),
    finalLimit: RICH_LIMIT,
    ...scope.options.live,
    onError: (error) => log(`stream edit failed: ${String(error)}`),
  });
  api.sendChatAction(chatId, "typing").catch(() => undefined);
  return {
    live,
    draft,
    said,
    lastId: () => lastId,
    async finish(markdown) {
      try {
        await live.finish(markdown);
      } finally {
        draft?.close();
        if (draftKey) state.drafts.delete(draftKey);
      }
    },
  };
}
