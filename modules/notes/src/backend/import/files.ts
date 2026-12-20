import type { ArtifactKindName } from "@mosaic/sdk";
import type { ArchiveLimits } from "./archive.ts";
import { unpack } from "./archive.ts";

/** A file a note of an export came with */
export interface ImportFile {
  name: string;
  data: Uint8Array;
}

// one file stays under what the artifact library takes
export const FILE_LIMITS: ArchiveLimits = {
  entries: 100_000,
  entryBytes: 20 * 1024 * 1024,
  totalBytes: 300 * 1024 * 1024,
};

// programs and installers are not taken, the same as with attachments of a chat
const PROGRAMS = new Set(
  "apk app bat cmd com dll dmg exe ipa jar msi pkg ps1 scr sh vbs".split(" "),
);

const TYPES: Record<string, { kind: ArtifactKindName; mime: string }> = {
  jpg: { kind: "image", mime: "image/jpeg" },
  jpeg: { kind: "image", mime: "image/jpeg" },
  png: { kind: "image", mime: "image/png" },
  gif: { kind: "image", mime: "image/gif" },
  webp: { kind: "image", mime: "image/webp" },
  heic: { kind: "image", mime: "image/heic" },
  pdf: { kind: "pdf", mime: "application/pdf" },
  mp3: { kind: "audio", mime: "audio/mpeg" },
  m4a: { kind: "audio", mime: "audio/mp4" },
  ogg: { kind: "audio", mime: "audio/ogg" },
  oga: { kind: "audio", mime: "audio/ogg" },
  amr: { kind: "audio", mime: "audio/amr" },
  "3gp": { kind: "audio", mime: "audio/3gpp" },
  mp4: { kind: "file", mime: "video/mp4" },
};

export const baseName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);
export const folderOf = (path: string): string => path.slice(0, path.lastIndexOf("/") + 1);

const extensionOf = (name: string): string =>
  name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";

/** The kind and type of a file by its name; anything unknown is a plain file that is only downloaded */
export const typeOf = (name: string): { kind: ArtifactKindName; mime: string } =>
  TYPES[extensionOf(name)] ?? { kind: "file", mime: "application/octet-stream" };

/** paths missing from the archive are simply absent from the answer */
export function filesOf(
  bytes: Uint8Array,
  paths: ReadonlySet<string>,
  limits = FILE_LIMITS,
): Map<string, Uint8Array> {
  if (paths.size === 0) return new Map();
  const { files } = unpack(
    bytes,
    (name) => paths.has(name) && !PROGRAMS.has(extensionOf(name)),
    limits,
  );
  return new Map(files.map((file) => [file.name, file.data]));
}
