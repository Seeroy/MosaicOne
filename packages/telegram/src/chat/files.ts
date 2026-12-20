import type { Composer, Context } from "grammy";
import type { IncomingFile } from "../ports/chat.ts";
import { format } from "../texts.ts";
import { afterMedia, fetchFile, followReply, originOf } from "./incoming.ts";
import type { AlbumItem } from "./options.ts";
import type { ChatScope } from "./scope.ts";

/** the most files one message of the agent takes */
const ALBUM_LIMIT = 6;
const ALBUM_WAIT_MS = 1200;

type TelegramFile = Pick<AlbumItem, "id" | "name" | "mime">;

export function registerChatFiles(bot: Composer<Context>, scope: ChatScope): void {
  const { chat, texts } = scope;

  async function onFile(ctx: Context, file: TelegramFile): Promise<void> {
    if (ctx.chat?.type !== "private" || ctx.from === undefined) return;
    const bytes = await fetchFile(scope, ctx, file.id);
    if (bytes === null) return;
    const incoming: IncomingFile = { fileName: file.name, mime: file.mime, bytes };
    const caption = ctx.message?.caption ?? "";
    const telegramId = BigInt(ctx.from.id);
    await followReply(scope, ctx);
    await afterMedia(
      scope,
      ctx,
      telegramId,
      await chat.sendFiles(telegramId, {
        text: caption,
        files: [incoming],
        ...(ctx.message && originOf(ctx.message)),
      }),
    );
  }

  /** The files of one album as one message of the owner */
  async function sendAlbum(ctx: Context, items: readonly AlbumItem[]): Promise<void> {
    if (ctx.from === undefined) return;
    const ordered = items.toSorted((left, right) => left.messageId - right.messageId);
    if (ordered.length > ALBUM_LIMIT)
      await ctx.reply(format(texts.albumTrimmed, { n: String(ALBUM_LIMIT) }));
    const files: IncomingFile[] = [];
    for (const item of ordered.slice(0, ALBUM_LIMIT)) {
      const bytes = await fetchFile(scope, ctx, item.id);
      if (bytes === null) return;
      files.push({ fileName: item.name, mime: item.mime, bytes });
    }
    const text = ordered
      .map((item) => item.caption)
      .filter(Boolean)
      .join("\n");
    const telegramId = BigInt(ctx.from.id);
    await followReply(scope, ctx);
    await afterMedia(
      scope,
      ctx,
      telegramId,
      await chat.sendFiles(telegramId, {
        text,
        files,
        ...(ctx.message && originOf(ctx.message)),
      }),
    );
  }

  /** A file of an album waits for its neighbours; a lone file goes at once */
  async function onAttachment(ctx: Context, file: TelegramFile): Promise<void> {
    const message = ctx.message;
    const group = message?.media_group_id;
    if (group === undefined || message === undefined) return onFile(ctx, file);
    if (ctx.chat?.type !== "private") return;
    const key = `${ctx.chat.id}:${group}`;
    const album = scope.state.albums.get(key);
    if (album) clearTimeout(album.timer);
    const items = [
      ...(album?.items ?? []),
      { ...file, messageId: message.message_id, caption: message.caption ?? "" },
    ];
    const timer = setTimeout(() => {
      scope.state.albums.delete(key);
      scope.background(sendAlbum(ctx, items));
    }, scope.options.albumWaitMs ?? ALBUM_WAIT_MS);
    scope.state.albums.set(key, { items, timer });
  }

  bot.on("message:photo", async (ctx) => {
    // Telegram sends each photo in several sizes, the last is the largest
    const photo = ctx.message.photo.at(-1);
    if (!photo) return;
    await onAttachment(ctx, {
      id: photo.file_id,
      name: `photo-${photo.file_unique_id}.jpg`,
      mime: "image/jpeg",
    });
  });

  bot.on("message:document", async (ctx) => {
    const { document } = ctx.message;
    await onAttachment(ctx, {
      id: document.file_id,
      name: document.file_name ?? `file-${document.file_unique_id}`,
      mime: document.mime_type ?? "",
    });
  });
}
