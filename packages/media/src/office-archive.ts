import { AppError } from "@mosaic/core";
import { unzipSync } from "fflate";
import { MediaErrors } from "./errors.ts";
import { MAX_UNPACKED_BYTES } from "./limits.ts";

// DOCX and XLSX are zip archives of XML, reading them here keeps the documents on our side (spec 6.8)

export const unreadable = (cause: unknown): AppError =>
  new AppError(MediaErrors.ATTACHMENT_UNREADABLE, { cause });

export function unpack(
  bytes: Uint8Array,
  wanted: (name: string) => boolean,
): Record<string, Uint8Array> {
  try {
    let total = 0;
    const files = unzipSync(bytes, {
      filter: (file) => {
        if (!wanted(file.name)) return false;
        // a stored entry is copied at its packed size, whatever it declares
        total += Math.max(file.size, file.originalSize);
        return total <= MAX_UNPACKED_BYTES;
      },
    });
    return files;
  } catch (error: unknown) {
    throw unreadable(error);
  }
}

export const text = (bytes: Uint8Array | undefined): string =>
  bytes === undefined ? "" : new TextDecoder("utf-8").decode(bytes);
