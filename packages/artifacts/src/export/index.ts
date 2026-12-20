import { AppError } from "@mosaic/core";
import { z } from "zod";
import { ArtifactErrors } from "../errors.ts";
import type { ArtifactKind } from "../kinds.ts";

export const ExportFormatSchema = z.enum(["docx", "pdf"]);
export type ExportFormat = z.output<typeof ExportFormatSchema>;

/** the layout runs inside the request, this much text takes a few seconds at most */
export const MAX_EXPORT_CHARS = 200_000;

const MIME = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pdf: "application/pdf",
} as const satisfies Record<ExportFormat, string>;

export interface DocumentSource {
  artifact: { kind: ArtifactKind; title: string };
  bytes: Uint8Array;
  /** the name the Markdown file would get */
  fileName: string;
}

export interface ExportedDocument {
  bytes: Uint8Array;
  mime: string;
  fileName: string;
}

async function render(text: string, title: string, format: ExportFormat): Promise<Uint8Array> {
  // the libraries are heavy and the worker, which shares this package, never needs them
  const { parseMarkdown } = await import("./markdown.ts");
  const blocks = parseMarkdown(text);
  switch (format) {
    case "docx":
      return (await import("./docx.ts")).toDocx(blocks, title);
    case "pdf":
      return (await import("./pdf.ts")).toPdf(blocks, title);
    default:
      return format satisfies never;
  }
}

/** A Markdown document as a Word or PDF file */
export async function exportDocument(
  source: DocumentSource,
  format: ExportFormat,
): Promise<ExportedDocument> {
  if (source.artifact.kind !== "document") throw new AppError(ArtifactErrors.ARTIFACT_NOT_DOCUMENT);
  const text = new TextDecoder().decode(source.bytes);
  if (text.length > MAX_EXPORT_CHARS) throw new AppError(ArtifactErrors.ARTIFACT_EXPORT_TOO_LARGE);
  const stem = source.fileName.replace(/\.(md|markdown|txt)$/i, "");
  return {
    bytes: await render(text, source.artifact.title, format),
    mime: MIME[format],
    fileName: `${stem}.${format}`,
  };
}
