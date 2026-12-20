import { AppError } from "@mosaic/core";
import { extractText, getDocumentProxy } from "unpdf";
import type { AttachmentClass } from "./classify.ts";
import { MediaErrors } from "./errors.ts";
import { MAX_SHEET_ROWS, PAGE_CHARS } from "./limits.ts";
import { docxToMarkdown } from "./docx.ts";
import { xlsxToSheets } from "./xlsx.ts";
import { decodeText, parseCsv, sheetMarkdown } from "./tables.ts";

/** Text of a PDF with a marker before each page; a scan with no text layer comes back empty */
export async function pdfToText(bytes: Uint8Array): Promise<string> {
  try {
    // pdf.js takes ownership of the buffer it is given, so it gets a copy
    const document = await getDocumentProxy(new Uint8Array(bytes));
    const { text } = await extractText(document, { mergePages: false });
    const pages = text.map((page, index) => `--- page ${index + 1} ---\n${page.trim()}`);
    return text.every((page) => page.trim() === "") ? "" : pages.join("\n\n");
  } catch (error: unknown) {
    throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE, { cause: error });
  }
}

/** null for images, audio and unknown files */
export async function documentText(
  cls: AttachmentClass,
  bytes: Uint8Array,
): Promise<string | null> {
  switch (cls) {
    case "docx":
      return docxToMarkdown(bytes);
    case "xlsx":
      return xlsxToSheets(bytes).map(sheetMarkdown).join("\n\n");
    case "csv": {
      const { rows, truncated } = parseCsv(decodeText(bytes), MAX_SHEET_ROWS);
      return sheetMarkdown({ name: "Table", rows, truncated });
    }
    case "text":
      return decodeText(bytes);
    case "pdf":
      return pdfToText(bytes);
    case "image":
    case "audio":
    case "other":
      return null;
    default:
      return cls satisfies never;
  }
}

/** Cuts a text into pages of about `size` characters, at line ends where there are any */
export function paginate(text: string, size: number = PAGE_CHARS): string[] {
  if (text === "") return [""];
  const pages: string[] = [];
  let rest = text;
  while (rest.length > size) {
    const cut = rest.lastIndexOf("\n", size);
    const at = cut > size / 2 ? cut + 1 : size;
    pages.push(rest.slice(0, at));
    rest = rest.slice(at);
  }
  pages.push(rest);
  return pages;
}
