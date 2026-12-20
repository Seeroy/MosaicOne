import type { Locale } from "@mosaic/i18n";
import { type Api, GrammyError, InlineKeyboard, InputFile } from "grammy";
import { errorMarkdown } from "./errors.ts";
import { type BotLinks, resolveLinks, screenButton } from "./links.ts";
import type { ChatArtifact } from "./ports/artifacts.ts";
import { botTexts } from "./texts.ts";
import { ChatTransport } from "./transport.ts";

/** Telegram takes a picture up to 10 MB and in these formats, anything else goes as a file */
const PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const CAPTION_LIMIT = 1024;

export interface ArtifactTarget {
  api: Api;
  chatId: number;
  locale: Locale;
  links: BotLinks;
}

/** The file or the button that opens it in the hub, never a public link; null when there is nothing to send */
export async function sendArtifact(
  { api, chatId, locale, links }: ArtifactTarget,
  artifact: ChatArtifact,
  words?: string,
): Promise<number | null> {
  if (artifact.kind === "gone") return null;
  const keyboard = new InlineKeyboard();
  const openable = screenButton(
    keyboard,
    botTexts(locale).openItem,
    `/artifacts?open=${artifact.id}`,
    await resolveLinks(links),
  );
  const markup = openable ? { reply_markup: keyboard } : {};
  if (artifact.kind === "failed")
    return new ChatTransport(api, chatId).send(
      errorMarkdown(locale, artifact.code),
      openable ? keyboard : undefined,
    );
  const { shape, file, title } = artifact;
  const caption = (words ?? title).slice(0, CAPTION_LIMIT);
  if (shape === "page" && openable)
    return (await api.sendMessage(chatId, caption, markup)).message_id;
  const upload = (): InputFile => new InputFile(file.bytes, file.fileName);
  const extra = { caption, ...markup };
  if (shape === "image" && PHOTO_MIME.has(file.mime) && file.bytes.byteLength <= PHOTO_BYTES) {
    try {
      return (await api.sendPhoto(chatId, upload(), extra)).message_id;
    } catch (error: unknown) {
      // a very long or very large picture is refused as a photo, the file still goes
      if (!(error instanceof GrammyError && error.error_code === 400)) throw error;
    }
  }
  return (await api.sendDocument(chatId, upload(), extra)).message_id;
}
