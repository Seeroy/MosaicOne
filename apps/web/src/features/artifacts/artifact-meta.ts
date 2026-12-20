import type { Artifact } from "@mosaic/api-client";
import {
  Code,
  File,
  FilePdf,
  FileText,
  FlowArrow,
  Globe,
  Image,
  MusicNote,
  type Icon,
  Table,
} from "@phosphor-icons/react";

export type ArtifactKind = Artifact["kind"];
export type ArtifactSource = Artifact["source"];

export const KINDS: readonly ArtifactKind[] = [
  "document",
  "html",
  "code",
  "table",
  "diagram",
  "image",
  "audio",
  "pdf",
  "file",
];

export const SOURCES: readonly ArtifactSource[] = ["owner", "agent", "job", "module"];

export const KIND_ICON: Record<ArtifactKind, Icon> = {
  document: FileText,
  html: Globe,
  code: Code,
  table: Table,
  diagram: FlowArrow,
  image: Image,
  audio: MusicNote,
  pdf: FilePdf,
  file: File,
};

/** svg is an image in the library but a page in the sandbox */
export type Preview =
  | "markdown"
  | "html"
  | "svg"
  | "code"
  | "table"
  | "diagram"
  | "pdf"
  | "image"
  | "audio"
  | "none";

export function previewOf(artifact: Pick<Artifact, "kind" | "mime">): Preview {
  switch (artifact.kind) {
    case "document":
      return "markdown";
    case "html":
      return "html";
    case "code":
      return "code";
    case "table":
      return "table";
    case "diagram":
      return "diagram";
    case "image":
      return artifact.mime === "image/svg+xml" ? "svg" : "image";
    case "audio":
      return "audio";
    case "pdf":
      return "pdf";
    case "file":
      return "none";
    default:
      return artifact.kind satisfies never;
  }
}

/** No public URL, the browser downloads by link under the session */
export const downloadHref = (id: string, version?: number): string =>
  `/api/artifacts/${id}/download${version === undefined ? "" : `?version=${version}`}`;

export const archiveHref = (ids: readonly string[]): string =>
  `/api/artifacts/archive?ids=${ids.join(",")}`;

const BYTE_UNITS = {
  en: { bytes: "B", larger: ["KB", "MB", "GB", "TB"] },
  ru: { bytes: "Б", larger: ["КБ", "МБ", "ГБ", "ТБ"] },
} as const;

export function formatBytes(bytes: number, locale = "en"): string {
  const words = locale === "ru" ? BYTE_UNITS.ru : BYTE_UNITS.en;
  if (bytes < 1024) return `${bytes} ${words.bytes}`;
  const units = words.larger;
  let value = bytes;
  let unit = -1;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const digits = value >= 100 || Number.isInteger(value) ? 0 : 1;
  const shown = new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  return `${shown} ${units[unit] ?? units[units.length - 1]}`;
}
