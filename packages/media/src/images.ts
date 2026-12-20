import { AppError } from "@mosaic/core";
import { extractImages, getDocumentProxy } from "unpdf";
import { MediaErrors } from "./errors.ts";
import { MAX_SCAN_PAGES, MODEL_IMAGE_BYTES, MODEL_IMAGE_SIDE } from "./limits.ts";
import type { LoadedAttachment } from "./prepare.ts";

// What a picture looks like on its way to a model (spec 6.8); the library keeps the owner's file as it was

/** a picture that cannot be decoded goes as it is, the provider is the one to refuse it */
export async function fitImage(
  bytes: Uint8Array,
  mime: string,
): Promise<{ bytes: Uint8Array; mime: string }> {
  try {
    const { width, height } = await new Bun.Image(bytes).metadata();
    if (Math.max(width, height) <= MODEL_IMAGE_SIDE && bytes.byteLength <= MODEL_IMAGE_BYTES) {
      return { bytes, mime };
    }
    const sized = () =>
      new Bun.Image(bytes).resize(MODEL_IMAGE_SIDE, MODEL_IMAGE_SIDE, {
        fit: "inside",
        withoutEnlargement: true,
      });
    // PNG keeps transparency and sharp text, but a photograph in it stays heavy
    if (mime === "image/png") {
      const png = await sized().png().bytes();
      if (png.byteLength <= MODEL_IMAGE_BYTES) return { bytes: png, mime };
    }
    return { bytes: await sized().jpeg({ quality: 85 }).bytes(), mime: "image/jpeg" };
  } catch {
    return { bytes, mime };
  }
}

export interface ScanPages {
  /** the largest picture of each page, as an image attachment */
  pages: LoadedAttachment[];
  /** pages of the document, which may be more than were taken */
  total: number;
}

/** The pages of a PDF without a text layer, as pictures a vision model can read */
export async function scanPages(
  attachment: LoadedAttachment,
  range: { from?: number; limit?: number } = {},
): Promise<ScanPages> {
  const from = range.from ?? 1;
  try {
    // pdf.js takes ownership of the buffer it is given, so it gets a copy
    const document = await getDocumentProxy(new Uint8Array(attachment.bytes));
    const pages: LoadedAttachment[] = [];
    const last = Math.min(document.numPages, from + (range.limit ?? MAX_SCAN_PAGES) - 1);
    for (let page = from; page <= last; page += 1) {
      const images = await extractImages(document, page, { format: "png" });
      // a scanned page is one big picture; stamps and logos beside it add nothing
      const largest = images.toSorted((a, b) => b.width * b.height - a.width * a.height)[0];
      if (!largest) continue;
      const fitted = await fitImage(largest.data, "image/png");
      pages.push({
        ...attachment,
        ...fitted,
        class: "image",
        name: `${attachment.name}, page ${page}`,
        size: fitted.bytes.byteLength,
      });
    }
    return { pages, total: document.numPages };
  } catch (error: unknown) {
    throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE, { cause: error });
  }
}
