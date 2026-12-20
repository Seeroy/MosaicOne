import type { Composer, Context } from "grammy";
import { whileHearing } from "./hearing.ts";
import { afterMedia, fetchFile, followReply, originOf } from "./incoming.ts";
import type { ChatScope } from "./scope.ts";

export function registerChatSpeech(bot: Composer<Context>, scope: ChatScope): void {
  const { chat } = scope;

  /** Voice messages, video notes and audio files are all heard through the voice role */
  async function onSpeech(
    ctx: Context,
    speech: { id: string; name: string; mime: string; seconds: number },
  ): Promise<void> {
    if (ctx.chat?.type !== "private" || ctx.from === undefined) return;
    const telegramId = BigInt(ctx.from.id);
    const caption = ctx.message?.caption;
    await followReply(scope, ctx);
    const outcome = await whileHearing(scope, ctx, speech.seconds, async () => {
      const bytes = await fetchFile(scope, ctx, speech.id);
      if (bytes === null) return null;
      return chat.sendVoice(telegramId, {
        audio: { fileName: speech.name, mime: speech.mime, bytes },
        telegramFileId: speech.id,
        durationSeconds: speech.seconds,
        ...(caption !== undefined && { caption }),
        ...(ctx.message && originOf(ctx.message)),
      });
    });
    if (outcome) await afterMedia(scope, ctx, telegramId, outcome);
  }

  bot.on("message:voice", (ctx) => {
    const { voice } = ctx.message;
    return onSpeech(ctx, {
      id: voice.file_id,
      name: "voice.ogg",
      mime: voice.mime_type ?? "audio/ogg",
      seconds: voice.duration,
    });
  });

  bot.on("message:video_note", (ctx) => {
    const note = ctx.message.video_note;
    return onSpeech(ctx, {
      id: note.file_id,
      name: "video-note.mp4",
      mime: "video/mp4",
      seconds: note.duration,
    });
  });

  bot.on("message:audio", (ctx) => {
    const { audio } = ctx.message;
    return onSpeech(ctx, {
      id: audio.file_id,
      name: audio.file_name ?? `audio-${audio.file_unique_id}.mp3`,
      mime: audio.mime_type ?? "audio/mpeg",
      seconds: audio.duration,
    });
  });
}
