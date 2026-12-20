import type { Message } from "grammy/types";
import type { ForwardedItem } from "../ports/forwards.ts";

/** What of a forwarded message can be kept; null for a kind the hub does not read */
export function forwardedItem(message: Message): ForwardedItem | null {
  const kept = { messageId: message.message_id, text: message.text ?? message.caption ?? "" };
  if (message.text !== undefined) return kept;
  // Telegram sends each photo in several sizes, the last is the largest
  const photo = message.photo?.at(-1);
  if (photo)
    return {
      ...kept,
      file: { id: photo.file_id, name: `photo-${photo.file_unique_id}.jpg`, mime: "image/jpeg" },
    };
  const { document, voice, video_note: note, audio } = message;
  if (voice)
    return {
      ...kept,
      speech: {
        id: voice.file_id,
        name: "voice.ogg",
        mime: voice.mime_type ?? "audio/ogg",
        seconds: voice.duration,
      },
    };
  if (note)
    return {
      ...kept,
      speech: {
        id: note.file_id,
        name: "video-note.mp4",
        mime: "video/mp4",
        seconds: note.duration,
      },
    };
  if (audio)
    return {
      ...kept,
      speech: {
        id: audio.file_id,
        name: audio.file_name ?? `audio-${audio.file_unique_id}.mp3`,
        mime: audio.mime_type ?? "audio/mpeg",
        seconds: audio.duration,
      },
    };
  if (document)
    return {
      ...kept,
      file: {
        id: document.file_id,
        name: document.file_name ?? `file-${document.file_unique_id}`,
        mime: document.mime_type ?? "",
      },
    };
  return null;
}
