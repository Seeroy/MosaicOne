import { type ArtifactKind, kindOf } from "@mosaic/artifacts";
import { AppError } from "@mosaic/core";
import { MediaErrors } from "./errors.ts";
import { BLOCKED_EXTENSIONS, MAX_ATTACHMENT_BYTES } from "./limits.ts";

export const ATTACHMENT_CLASSES = [
  "image",
  "pdf",
  "docx",
  "xlsx",
  "csv",
  "text",
  "audio",
  "other",
] as const;
export type AttachmentClass = (typeof ATTACHMENT_CLASSES)[number];

export interface Classified {
  class: AttachmentClass;
  /** what the bytes are, from their signature when they have one; the declared type is only a hint */
  mime: string;
  kind: ArtifactKind;
}

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const startsWith = (bytes: Uint8Array, signature: readonly number[]): boolean =>
  signature.every((byte, index) => bytes[index] === byte);

const ascii = (bytes: Uint8Array, from: number, to: number): string =>
  String.fromCharCode(...bytes.slice(from, to));

function sniffImage(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (ascii(bytes, 0, 4) === "GIF8") return "image/gif";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  return null;
}

const extensionOf = (fileName: string): string => (fileName.split(".").pop() ?? "").toLowerCase();

const TEXT_EXTENSIONS: ReadonlySet<string> = new Set([
  "txt",
  "md",
  "json",
  "xml",
  "yaml",
  "yml",
  "log",
  "html",
  "htm",
  "svg",
  "tsv",
  "ini",
  "toml",
  "ts",
  "tsx",
  "js",
  "jsx",
  "py",
  "go",
  "rs",
  "java",
  "kt",
  "sql",
  "sh",
  "css",
]);

const AUDIO_EXTENSIONS: ReadonlySet<string> = new Set(["ogg", "oga", "mp3", "wav", "m4a", "opus"]);

/** A text file has no signature: no NUL bytes in the first kilobytes is as much as can be said */
const looksLikeText = (bytes: Uint8Array): boolean => !bytes.slice(0, 4096).includes(0);

/** bytes are checked before the name, so a renamed file cannot pass as something else */
export function classify(bytes: Uint8Array, declaredMime: string, fileName: string): Classified {
  const declared = (declaredMime.split(";")[0] ?? "").trim().toLowerCase();
  const extension = extensionOf(fileName);
  if (bytes.byteLength === 0) throw new AppError(MediaErrors.ATTACHMENT_UNREADABLE);
  if (bytes.byteLength > MAX_ATTACHMENT_BYTES) throw new AppError(MediaErrors.ATTACHMENT_TOO_LARGE);
  if (BLOCKED_EXTENSIONS.has(extension))
    throw new AppError(MediaErrors.ATTACHMENT_TYPE_NOT_ALLOWED);

  const image = sniffImage(bytes);
  if (image !== null) return { class: "image", mime: image, kind: "image" };
  if (ascii(bytes, 0, 5) === "%PDF-") return { class: "pdf", mime: "application/pdf", kind: "pdf" };
  const zip = startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]);
  if (zip && (extension === "docx" || declared === DOCX))
    return { class: "docx", mime: DOCX, kind: "file" };
  if (zip && (extension === "xlsx" || declared === XLSX))
    return { class: "xlsx", mime: XLSX, kind: "file" };
  if (declared.startsWith("audio/") || AUDIO_EXTENSIONS.has(extension)) {
    return {
      class: "audio",
      mime: declared.startsWith("audio/") ? declared : "audio/mpeg",
      kind: "audio",
    };
  }
  const csv = extension === "csv" || declared === "text/csv";
  // the declared type says text or the name does, and the bytes agree
  if (
    looksLikeText(bytes) &&
    (declared.startsWith("text/") ||
      declared === "application/json" ||
      TEXT_EXTENSIONS.has(extension) ||
      csv)
  ) {
    const kind = kindOf(csv ? "text/csv" : declared, fileName);
    return {
      class: csv ? "csv" : "text",
      mime: csv ? "text/csv" : declared.startsWith("text/") ? declared : "text/plain",
      // the model reads an SVG as markup; the library keeps it as an image
      kind: kind === "file" ? "document" : kind,
    };
  }
  // legacy .doc and .xls and the rest are kept as they are and described by name, type and size
  return { class: "other", mime: declared || "application/octet-stream", kind: "file" };
}
