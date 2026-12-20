/** What may be attached to a message; the Bot API hands a bot at most 20 MB, the web follows the same line */
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
/** An image goes to the model as base64 in the request, so it is shrunk to this side and weight first */
export const MODEL_IMAGE_SIDE = 2048;
export const MODEL_IMAGE_BYTES = 4 * 1024 * 1024;
/** Pages of a scan read as pictures; each one costs like an image */
export const MAX_SCAN_PAGES = 8;
export const MAX_ATTACHMENTS_PER_MESSAGE = 6;
/** The text of a document read into one page of `read_attachment` */
export const PAGE_CHARS = 8000;
/** How much of a document goes into the prompt itself; the rest is read by pages */
export const PROMPT_DOCUMENT_CHARS = 6000;
/** A spreadsheet is cut to this many rows per sheet while reading, so a huge export cannot eat the memory */
export const MAX_SHEET_ROWS = 50_000;
/** What an archive may unpack to; guards a docx or xlsx made to blow up */
export const MAX_UNPACKED_BYTES = 80 * 1024 * 1024;
export const DEFAULT_IMAGE_DAILY_LIMIT = 20;
export const MAX_VOICE_BYTES = 20 * 1024 * 1024;

/** Extensions nobody attaches to a chat on purpose: programs and installers */
export const BLOCKED_EXTENSIONS: ReadonlySet<string> = new Set([
  "exe",
  "dll",
  "msi",
  "bat",
  "cmd",
  "com",
  "scr",
  "apk",
  "dmg",
  "pkg",
  "jar",
  "vbs",
  "ps1",
]);
