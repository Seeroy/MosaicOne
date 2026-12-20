import { type Context, GrammyError } from "grammy";
import type { MediaOutcome, MessageOrigin } from "../ports/chat.ts";
import { format } from "../texts.ts";
import { ChatTransport } from "../transport.ts";
import { afterRun } from "./outcomes.ts";
import type { ChatScope } from "./scope.ts";

/** The message the owner replied to; in a topic every message "replies" to the start of the topic */
const repliedIn = (message: {
  message_thread_id?: number | undefined;
  reply_to_message?: { message_id: number } | undefined;
}): number | undefined => {
  const replied = message.reply_to_message?.message_id;
  return replied === message.message_thread_id ? undefined : replied;
};

export const originOf = (message: {
  message_id: number;
  media_group_id?: string | undefined;
  forward_origin?: unknown;
  message_thread_id?: number | undefined;
  reply_to_message?: { message_id: number } | undefined;
}): MessageOrigin => {
  const replied = repliedIn(message);
  return {
    // an album is one message of the owner made of several, so no single edit stands for it
    ...(message.media_group_id === undefined && { messageId: message.message_id }),
    ...(message.forward_origin !== undefined && { forwarded: true }),
    ...(replied !== undefined && { repliedTo: replied }),
  };
};

/** A reply to an older message goes on with its part before the words are sent */
export async function followReply({ chat, texts }: ChatScope, ctx: Context): Promise<void> {
  const replied = ctx.message && repliedIn(ctx.message);
  if (replied === undefined || ctx.from === undefined) return;
  const continued = await chat.continueFrom(BigInt(ctx.from.id), replied);
  if (continued?.backToMain) await ctx.reply(texts.backToMain);
  if (continued?.since) await ctx.reply(format(texts.part.continued, { date: continued.since }));
}

/** One file from Telegram into memory; null with the reply already sent when it cannot be had */
export async function fetchFile(
  scope: ChatScope,
  ctx: Context,
  fileId: string,
): Promise<Uint8Array | null> {
  try {
    const file = await ctx.api.getFile(fileId);
    if (file.file_path === undefined) throw new Error("no file_path");
    return await scope.options.download(file.file_path);
  } catch (error: unknown) {
    // the Bot API refuses anything over 20 MB with "file is too big"
    if (error instanceof GrammyError && error.description.includes("too big")) {
      const web = scope.options.webUrl?.replace(/\/$/, "");
      await ctx.reply(format(scope.texts.fileTooBig, { url: web ?? "" }).trim());
    } else {
      scope.log(`file download failed: ${error instanceof Error ? error.message : String(error)}`);
      if (ctx.chat)
        await new ChatTransport(ctx.api, ctx.chat.id).send(
          scope.explain("TELEGRAM_FILE_UNAVAILABLE"),
        );
    }
    return null;
  }
}

export async function afterMedia(
  scope: ChatScope,
  ctx: Context,
  telegramId: bigint,
  outcome: MediaOutcome,
): Promise<void> {
  if (ctx.chat) await afterRun(scope, ctx, ctx.chat.id, telegramId, outcome);
}
