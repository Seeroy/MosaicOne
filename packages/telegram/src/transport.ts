import { type Api, GrammyError, InlineKeyboard } from "grammy";
import type { InputRichMessage } from "grammy/types";
import type { RichContent } from "./blocks.ts";
import { markdownToHtml, markdownToPlain, splitMessage } from "./markdown.ts";
import { richMarkdown } from "./rich-markdown.ts";
import { type LiveTransport, RateLimited } from "./stream.ts";

/** The longest rich message Telegram takes is 32768 characters; a margin is left for what escaping adds */
export const RICH_LIMIT = 30_000;

const isParseError = (error: unknown): boolean =>
  error instanceof GrammyError &&
  error.error_code === 400 &&
  error.description.includes("can't parse entities");

export const isNotModified = (error: unknown): boolean =>
  error instanceof GrammyError &&
  error.error_code === 400 &&
  error.description.includes("message is not modified");

/** too many blocks, unreadable markup or a server without rich messages */
const isRefused = (error: unknown): boolean =>
  error instanceof GrammyError && (error.error_code === 400 || error.error_code === 404);

/** A 429 that autoRetry gave up on becomes the stream's own back-off */
function translate(error: unknown): unknown {
  if (error instanceof GrammyError && error.error_code === 429)
    return new RateLimited((error.parameters.retry_after ?? 1) * 1000);
  return error;
}

/** rich first, then HTML, then plain text when Telegram refuses */
export class ChatTransport {
  constructor(
    private readonly api: Api,
    private readonly chatId: number,
  ) {}

  async send(markdown: string, keyboard?: InlineKeyboard, replyTo?: number): Promise<number> {
    const extra = {
      ...(keyboard && { reply_markup: keyboard }),
      ...(replyTo !== undefined && {
        reply_parameters: { message_id: replyTo, allow_sending_without_reply: true },
      }),
    };
    try {
      return (
        await this.api.sendMessage(this.chatId, markdownToHtml(markdown), {
          parse_mode: "HTML",
          ...extra,
        })
      ).message_id;
    } catch (error: unknown) {
      if (!isParseError(error)) throw translate(error);
      return (await this.api.sendMessage(this.chatId, markdownToPlain(markdown), extra)).message_id;
    }
  }

  /** The answer of a model; the ids of the messages it took, the keyboard is under the last one */
  async answer(markdown: string, keyboard?: InlineKeyboard): Promise<number[]> {
    const sent = await this.sendRich({ markdown: richMarkdown(markdown) }, keyboard);
    return sent === null ? this.sendParts(splitMessage(markdown), keyboard) : [sent];
  }

  /** The same, taking the place of a message that is already there */
  async replace(messageId: number, markdown: string, keyboard?: InlineKeyboard): Promise<number[]> {
    if (await this.editRich(messageId, { markdown: richMarkdown(markdown) }, keyboard))
      return [messageId];
    const [first = "", ...rest] = splitMessage(markdown);
    await this.edit(messageId, first, rest.length === 0 ? keyboard : undefined);
    return [messageId, ...(await this.sendParts(rest, keyboard))];
  }

  async card(content: RichContent, keyboard?: InlineKeyboard): Promise<number> {
    const sent = await this.sendRich({ blocks: content.blocks }, keyboard);
    return sent ?? this.send(splitMessage(content.markdown)[0] ?? "", keyboard);
  }

  async redraw(messageId: number, content: RichContent, keyboard?: InlineKeyboard): Promise<void> {
    if (await this.editRich(messageId, { blocks: content.blocks }, keyboard)) return;
    await this.edit(messageId, splitMessage(content.markdown)[0] ?? "", keyboard);
  }

  private async sendParts(parts: readonly string[], keyboard?: InlineKeyboard): Promise<number[]> {
    const ids: number[] = [];
    for (const [index, part] of parts.entries())
      ids.push(await this.send(part, index === parts.length - 1 ? keyboard : undefined));
    return ids;
  }

  /** null when Telegram refuses it as a rich message */
  private async sendRich(
    message: InputRichMessage,
    keyboard: InlineKeyboard | undefined,
  ): Promise<number | null> {
    try {
      const extra = keyboard ? { reply_markup: keyboard } : {};
      return (await this.api.sendRichMessage(this.chatId, message, extra)).message_id;
    } catch (error: unknown) {
      if (!isRefused(error)) throw translate(error);
      return null;
    }
  }

  private async editRich(
    messageId: number,
    message: InputRichMessage,
    keyboard: InlineKeyboard | undefined,
  ): Promise<boolean> {
    try {
      await this.api.editMessageText(this.chatId, messageId, message, {
        reply_markup: keyboard ?? new InlineKeyboard(),
      });
      return true;
    } catch (error: unknown) {
      if (isNotModified(error)) return true;
      if (!isRefused(error)) throw translate(error);
      return false;
    }
  }

  async edit(messageId: number, markdown: string, keyboard?: InlineKeyboard): Promise<void> {
    // an edit without a keyboard also removes the old one, which is how the stop button goes away
    const extra = { reply_markup: keyboard ?? new InlineKeyboard() };
    try {
      await this.api.editMessageText(this.chatId, messageId, markdownToHtml(markdown), {
        parse_mode: "HTML",
        ...extra,
      });
    } catch (error: unknown) {
      if (isNotModified(error)) return;
      if (!isParseError(error)) throw translate(error);
      await this.api.editMessageText(this.chatId, messageId, markdownToPlain(markdown), extra);
    }
  }
}

/** A draft disappears after 30 seconds without an update, and a tool may run longer than that */
const DRAFT_HEARTBEAT_MS = 15_000;
// several tools may start at once, and a draft update is a call like any other
const THINKING_INTERVAL_MS = 1000;

export interface DraftStream {
  transport: LiveTransport;
  draftId: number;
  /** new words for the thinking block, shown while no answer text has come yet */
  thinking(text: string): void;
  /** stops the heartbeat when the run ends without a final message */
  close(): void;
}

/** streams into one draft with the native stop button; null when drafts are refused */
export async function startDraft(
  api: Api,
  chatId: number,
  placeholder: string,
  options: {
    heartbeatMs?: number | undefined;
    log(message: string): void;
    /** the words of Telegram's "thinking" block shown until the answer starts; without it the placeholder is text */
    thinking?: string | undefined;
    /** the id of the last real message, once the draft became one */
    onSent?: ((messageId: number) => void) | undefined;
  },
): Promise<DraftStream | null> {
  const draftId = 1 + Math.floor(Math.random() * 2_000_000_000);
  const real = new ChatTransport(api, chatId);
  let latest = placeholder;
  let thinkingText = options.thinking;
  const push = async (markdown: string): Promise<void> => {
    latest = markdown;
    // before the first words the draft is Telegram's own "thinking" block, not three dots
    const message =
      markdown === placeholder && thinkingText !== undefined
        ? { blocks: [{ type: "thinking" as const, text: thinkingText }] }
        : { markdown: richMarkdown(markdown.slice(0, RICH_LIMIT)) };
    try {
      await api.sendRichMessageDraft(chatId, draftId, message, {
        can_stop: true,
        keep_on_stop: true,
      });
    } catch (error: unknown) {
      throw translate(error);
    }
  };
  try {
    await push(placeholder);
  } catch (error: unknown) {
    options.log(`drafts refused, editing a message instead: ${String(error)}`);
    return null;
  }
  const timer = setInterval(() => {
    push(latest).catch((error: unknown) => options.log(`draft heartbeat failed: ${String(error)}`));
  }, options.heartbeatMs ?? DRAFT_HEARTBEAT_MS);
  let pending: ReturnType<typeof setTimeout> | null = null;
  let thoughtAt = 0;
  const thinking = (text: string): void => {
    thinkingText = text;
    if (latest !== placeholder || pending !== null) return;
    pending = setTimeout(
      () => {
        pending = null;
        thoughtAt = Date.now();
        if (latest !== placeholder) return;
        push(placeholder).catch((error: unknown) =>
          options.log(`draft thinking failed: ${String(error)}`),
        );
      },
      Math.max(0, thoughtAt + THINKING_INTERVAL_MS - Date.now()),
    );
  };
  const close = (): void => {
    clearInterval(timer);
    if (pending !== null) clearTimeout(pending);
  };
  const settle = async (markdown: string): Promise<number> => {
    const ids = await real.answer(markdown);
    for (const id of ids) options.onSent?.(id);
    return ids.at(-1) ?? draftId;
  };
  let placed = false;
  return {
    draftId,
    thinking,
    close,
    transport: {
      send: async (markdown, { stopButton }) => {
        if (!stopButton) return settle(markdown);
        // the placeholder is already shown by the first push
        if (!placed) placed = true;
        else await push(markdown);
        return draftId;
      },
      edit: async (_id, markdown, { stopButton }) => {
        if (stopButton) return push(markdown);
        close();
        await settle(markdown);
      },
    },
  };
}
