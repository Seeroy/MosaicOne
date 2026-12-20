import { z } from "zod";

export const ARTIFACT_KINDS = [
  "document",
  "html",
  "code",
  "table",
  "diagram",
  "image",
  "audio",
  "pdf",
  "file",
] as const;

export const ArtifactKindSchema = z.enum(ARTIFACT_KINDS);
export type ArtifactKind = z.output<typeof ArtifactKindSchema>;

export const ARTIFACT_SOURCES = ["owner", "agent", "job", "module"] as const;
export const ArtifactSourceSchema = z.enum(ARTIFACT_SOURCES);
export type ArtifactSource = z.output<typeof ArtifactSourceSchema>;

/** the other kinds arrive as files and are read through their extracted text */
const TEXT_KINDS: ReadonlySet<ArtifactKind> = new Set([
  "document",
  "html",
  "code",
  "table",
  "diagram",
]);

export const isTextKind = (kind: ArtifactKind): boolean => TEXT_KINDS.has(kind);

const DEFAULT_MIME: Record<ArtifactKind, string> = {
  document: "text/markdown",
  html: "text/html",
  code: "text/plain",
  table: "text/csv",
  diagram: "text/vnd.mermaid",
  image: "image/png",
  audio: "audio/mpeg",
  pdf: "application/pdf",
  file: "application/octet-stream",
};

export const defaultMime = (kind: ArtifactKind): string => DEFAULT_MIME[kind];

const TEXT_APPLICATION = new Set([
  "application/json",
  "application/xml",
  "application/x-yaml",
  "application/javascript",
  "application/typescript",
]);

/** A mime whose bytes are text a person can read and a search can look through */
export const isTextMime = (mime: string): boolean => {
  const base = (mime.split(";")[0] ?? "").trim().toLowerCase();
  return base.startsWith("text/") || base === "image/svg+xml" || TEXT_APPLICATION.has(base);
};

/** anything unknown is a plain `file` */
export function kindOf(mime: string, fileName?: string): ArtifactKind {
  const base = (mime.split(";")[0] ?? "").trim().toLowerCase();
  const extension = (fileName?.split(".").pop() ?? "").toLowerCase();
  if (base === "text/html" || extension === "html" || extension === "htm") return "html";
  if (base === "text/markdown" || extension === "md") return "document";
  if (base === "text/csv" || extension === "csv") return "table";
  if (extension === "mmd" || base === "text/vnd.mermaid") return "diagram";
  if (base.startsWith("image/")) return "image";
  if (base.startsWith("audio/")) return "audio";
  if (base === "application/pdf") return "pdf";
  if (base === "application/json" || CODE_EXTENSIONS.has(extension)) return "code";
  return "file";
}

const CODE_EXTENSIONS: ReadonlySet<string> = new Set([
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
  "yaml",
  "yml",
  "toml",
  "json",
]);

/** The file name a download gets: the title with an extension that matches what the bytes are */
export function downloadName(
  artifact: { kind: ArtifactKind; title: string; mime: string; language: string | null },
  version?: number,
): string {
  const safe =
    [...artifact.title]
      .map((char) => (char.charCodeAt(0) < 32 || `\\/:*?"<>|`.includes(char) ? " " : char))
      .join("")
      .replaceAll(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "artifact";
  const base = (artifact.mime.split(";")[0] ?? "").trim().toLowerCase();
  const extension = EXTENSIONS[base] ?? kindExtension(artifact.kind, artifact.language);
  const stem = version === undefined ? safe : `${safe} (v${version})`;
  return safe.toLowerCase().endsWith(`.${extension}`) ? stem : `${stem}.${extension}`;
}

const EXTENSIONS: Record<string, string> = {
  "text/markdown": "md",
  "text/html": "html",
  "text/csv": "csv",
  "text/vnd.mermaid": "mmd",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "application/pdf": "pdf",
  "application/json": "json",
};

function kindExtension(kind: ArtifactKind, language: string | null): string {
  switch (kind) {
    case "document":
      return "md";
    case "html":
      return "html";
    case "table":
      return "csv";
    case "diagram":
      return "mmd";
    case "code":
      return language && /^[a-z0-9]{1,8}$/i.test(language) ? language.toLowerCase() : "txt";
    case "image":
      return "png";
    case "audio":
      return "mp3";
    case "pdf":
      return "pdf";
    case "file":
      return "bin";
    default:
      return kind satisfies never;
  }
}
