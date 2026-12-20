import {
  documentText,
  IMAGE_SIZES,
  type LoadedAttachment,
  paginate,
  scanPages,
} from "@mosaic/media";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";
import { LongOperation } from "./long-operation.ts";
import type { ArtifactRef } from "./ports.ts";

// The tools of media: reading an attachment by pages and making a picture

/** Where read_attachment gets a file from: the artifact behind an attachment of the owner */
export interface AttachmentSource {
  find(artifactId: string): Promise<LoadedAttachment | null>;
  /** the vision role's description of an image; absent when no such role is set up */
  describeImage?: ((attachment: LoadedAttachment) => Promise<string>) | undefined;
}

/** holds a slot in the owner's daily pictures until released, `left` counts what remains after */
export type PictureRoom =
  | { ok: false; limit: number }
  | { ok: true; left: number; release(): Promise<void> };

export interface ImageGenerationStore {
  /** takes the room before the drawing, so nobody else is given it meanwhile */
  reserve(): Promise<PictureRoom>;
  generate(input: {
    prompt: string;
    size: (typeof IMAGE_SIZES)[number];
    title: string;
  }): Promise<ArtifactRef>;
  /** moves the picture to the trash: what "Undo" does */
  trash(artifactId: string): Promise<void>;
}

export function createAttachmentTools(source: AttachmentSource): CoreTool[] {
  const read = defineCoreTool({
    name: "read_attachment",
    label: { ru: "Читаю вложение", en: "Read an attachment" },
    about: async ({ id }) => (await source.find(id))?.name ?? null,
    description:
      "Read a file the owner attached, by the attachment id from the message. Documents come as Markdown in pages: the first page is already in the message when the file is long, ask for page 2, 3 and so on to continue. Spreadsheets and CSV are tables, PDF has a marker per page. For an image it returns what the vision model sees in it.",
    kind: "read",
    bringsContent: true,
    input: z.object({
      id: z.uuid().describe("the attachment id"),
      page: z.number().int().min(1).default(1),
    }),
    run: async ({ id, page }) => {
      const found = await source.find(id);
      if (!found) return { error: `No attachment ${id}` };
      if (found.class === "image") {
        if (!source.describeImage)
          return { error: "This is an image and no vision model is set up to read it" };
        return { name: found.name, description: await source.describeImage(found) };
      }
      let text: string | null;
      try {
        text = await documentText(found.class, found.bytes);
      } catch {
        return { error: `The file ${found.name} could not be read` };
      }
      if (text === null)
        return { error: `The file ${found.name} (${found.mime}) has no text to read` };
      if (text.trim() === "") {
        // a scan: its pages are pictures, one is looked at per call
        if (found.class === "pdf" && source.describeImage) {
          const scan = await scanPages(found, { from: page, limit: 1 });
          const picture = scan.pages[0];
          if (picture) {
            return {
              name: found.name,
              page,
              pages: scan.total,
              description: await source.describeImage(picture),
            };
          }
        }
        return { name: found.name, pages: 1, page: 1, text: "(no text)" };
      }
      const pages = paginate(text);
      if (page > pages.length) return { error: `The file has ${pages.length} pages` };
      return { name: found.name, page, pages: pages.length, text: pages[page - 1] };
    },
  });
  return [read];
}

const ImageToolOutput = z.object({ artifact: z.object({ id: z.uuid() }) });

export const PictureInputSchema = z.object({
  prompt: z.string().trim().min(3).max(4000),
  size: z.enum(IMAGE_SIZES).default("1024x1024"),
  title: z.string().trim().min(1).max(200).optional(),
});

export type PictureInput = z.output<typeof PictureInputSchema>;

export const pictureName = ({ title, prompt }: PictureInput): string =>
  title ?? prompt.slice(0, 60);

/** takes a place in the day and starts drawing; the place is held until the drawing ends */
export async function startPicture(
  store: ImageGenerationStore,
  input: PictureInput,
): Promise<LongOperation | Extract<PictureRoom, { ok: false }>> {
  const room = await store.reserve();
  if (!room.ok) return room;
  const title = pictureName(input);
  return new LongOperation(
    title,
    store
      .generate({ prompt: input.prompt, size: input.size, title })
      .then((artifact) => ({ artifact, created: true, leftToday: room.left }))
      .finally(() => room.release()),
  );
}

export function createImageTools(store: ImageGenerationStore): CoreTool[] {
  const generate = defineCoreTool({
    name: "generate_image",
    label: { ru: "Картинка", en: "Picture" },
    about: ({ title, prompt }) => title ?? prompt,
    description:
      "Draw a picture from a text description and save it as an image artifact; the chat shows it as a card. Describe the subject, style and details. The owner has a daily limit of pictures, so make one only when asked or clearly useful.",
    kind: "write",
    reversible: true,
    input: PictureInputSchema,
    run: async (input) => {
      // a slow provider must not hold the answer: past the wait the picture arrives as a separate message
      const started = await startPicture(store, input);
      if (started instanceof LongOperation) return started;
      return {
        error: `The daily limit of ${started.limit} generated images is used up, tell the owner it resets at midnight`,
      };
    },
    undo: async (_input, _context, output) => {
      const parsed = ImageToolOutput.safeParse(output);
      if (parsed.success) await store.trash(parsed.data.artifact.id);
      return { undone: true };
    },
  });
  return [generate];
}
