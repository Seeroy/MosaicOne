import type { ChatCompletionContentPart } from "openai/resources/chat/completions";
import { z } from "zod";
import { ATTACHMENT_CLASSES } from "./classify.ts";
import { documentText, paginate, pdfToText } from "./document.ts";
import { fitImage, scanPages } from "./images.ts";
import { PROMPT_DOCUMENT_CHARS } from "./limits.ts";

/** How an attachment is stored on a message (`message.parts`); the bytes live in the artifact it points at */
export const AttachmentPartSchema = z.object({
  type: z.literal("attachment"),
  artifactId: z.uuid(),
  name: z.string(),
  mime: z.string(),
  size: z.number().int().nonnegative(),
  class: z.enum(ATTACHMENT_CLASSES),
});
export type AttachmentPart = z.output<typeof AttachmentPartSchema>;

/** The attachments among the parts of a message; anything else in `parts` is not ours to read */
export function attachmentsOf(parts: unknown): AttachmentPart[] {
  const list = z.array(z.unknown()).safeParse(parts);
  if (!list.success) return [];
  return list.data.flatMap((part) => {
    const parsed = AttachmentPartSchema.safeParse(part);
    return parsed.success ? [parsed.data] : [];
  });
}

export interface LoadedAttachment extends AttachmentPart {
  bytes: Uint8Array;
}

export interface PrepareOptions {
  /** what the chat model itself accepts */
  capabilities: { vision: boolean; pdf: boolean };
  /** the `vision` role, when one is set: describes an image for a model that cannot see */
  describeImage?: ((attachment: LoadedAttachment) => Promise<string>) | undefined;
}

const base64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64");

const label = (attachment: AttachmentPart): string =>
  `"${attachment.name}" (attachment id ${attachment.artifactId}, ${attachment.mime}, ${attachment.size} bytes)`;

async function describe(attachment: LoadedAttachment, options: PrepareOptions): Promise<string> {
  if (attachment.class === "image") {
    if (options.capabilities.vision) return ""; // sent as a part, see below
    return options.describeImage
      ? `[Description of the image ${label(attachment)}, made by a separate vision model]\n${await options.describeImage(attachment)}`
      : `[An image ${label(attachment)} is attached, but no model that can see is set up: tell the owner to connect one in AI settings]`;
  }
  if (attachment.class === "pdf" && options.capabilities.pdf) return "";
  if (attachment.class === "audio")
    return `[An audio file ${label(attachment)} is attached; it is kept as an artifact and cannot be listened to here]`;
  let text: string | null;
  try {
    text = await documentText(attachment.class, attachment.bytes);
  } catch {
    return `[The file ${label(attachment)} could not be read]`;
  }
  if (text === null)
    return `[A file ${label(attachment)} is attached; its content cannot be read here]`;
  if (text.trim() === "") return `[The file ${label(attachment)} has no text]`;
  const pages = paginate(text, PROMPT_DOCUMENT_CHARS);
  const more =
    pages.length > 1
      ? `\n[The file is cut here, ${pages.length} parts in all: call read_attachment with this id and page 2..${pages.length} for the rest]`
      : "";
  return `[Content of the file ${label(attachment)}, as Markdown]\n${pages[0] ?? ""}${more}`;
}

async function imagePart(attachment: LoadedAttachment): Promise<ChatCompletionContentPart> {
  const picture = await fitImage(attachment.bytes, attachment.mime);
  return {
    type: "image_url",
    image_url: { url: `data:${picture.mime};base64,${base64(picture.bytes)}` },
  };
}

/** null when the file has text, cannot be read as a scan, or no model can look at it */
async function scanParts(
  attachment: LoadedAttachment,
  options: PrepareOptions,
): Promise<ChatCompletionContentPart[] | null> {
  if (attachment.class !== "pdf" || options.capabilities.pdf) return null;
  const { capabilities, describeImage } = options;
  if (!capabilities.vision && !describeImage) return null;
  let scan;
  try {
    if ((await pdfToText(attachment.bytes)) !== "") return null;
    scan = await scanPages(attachment);
  } catch {
    return null;
  }
  if (scan.pages.length === 0) return null;
  const cut =
    scan.total > scan.pages.length
      ? ` Only ${scan.pages.length} of ${scan.total} pages are given.`
      : "";
  const parts: ChatCompletionContentPart[] = [
    { type: "text", text: `[Scanned PDF ${label(attachment)}, read as pictures.${cut}]` },
  ];
  for (const page of scan.pages) {
    if (capabilities.vision)
      parts.push({ type: "text", text: `[${page.name}]` }, await imagePart(page));
    else if (describeImage) {
      parts.push({
        type: "text",
        text: `[Description of ${page.name}, made by a separate vision model]\n${await describeImage(page)}`,
      });
    }
  }
  return parts;
}

/** a plain string when there is nothing but text (spec 6.8) */
export async function prepareContent(
  text: string,
  attachments: readonly LoadedAttachment[],
  options: PrepareOptions,
): Promise<string | ChatCompletionContentPart[]> {
  if (attachments.length === 0) return text;
  const parts: ChatCompletionContentPart[] = [];
  if (text.trim() !== "") parts.push({ type: "text", text });
  for (const attachment of attachments) {
    const scan = await scanParts(attachment, options);
    if (scan) {
      parts.push(...scan);
      continue;
    }
    const note = await describe(attachment, options);
    if (note !== "") parts.push({ type: "text", text: note });
    if (attachment.class === "image" && options.capabilities.vision) {
      parts.push({
        type: "text",
        text: `[Image ${label(attachment)}]`,
      });
      parts.push(await imagePart(attachment));
    } else if (attachment.class === "pdf" && options.capabilities.pdf) {
      parts.push({ type: "text", text: `[PDF ${label(attachment)}]` });
      parts.push({
        type: "file",
        file: {
          filename: attachment.name,
          file_data: `data:application/pdf;base64,${base64(attachment.bytes)}`,
        },
      });
    }
  }
  if (parts.length === 0) parts.push({ type: "text", text: "(no text)" });
  return parts;
}

/** One line per attachment for the history of a conversation, where the files themselves are not resent */
export function historyNote(attachments: readonly AttachmentPart[]): string {
  return attachments
    .map((attachment) => `[attached: ${label(attachment)}; read it with read_attachment]`)
    .join("\n");
}
