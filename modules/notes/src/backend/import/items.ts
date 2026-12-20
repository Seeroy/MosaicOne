import { createHash } from "node:crypto";
import type { ImportFile } from "./files.ts";

const TITLE_LENGTH = 80;
const MAX_TITLE = 200;
const MAX_BODY = 50_000;

/** A note read from a file, before it is a note of the hub */
export interface ImportItem {
  /** how the same thing is recognised in the next export */
  key: string;
  title: string;
  body: string;
  pinned: boolean;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
  files: ImportFile[];
}

export interface ParsedImport {
  items: ImportItem[];
  /** left out on purpose: deleted in the source */
  trashed: number;
  /** nothing to keep: no title and no text */
  empty: number;
  /** pictures, files and voice messages the kept notes name */
  attachments: number;
  /** those of them that cannot be carried over: not in the upload, too big or a program */
  lost: number;
  /** files or records that could not be read */
  broken: number;
}

export const fingerprint = (...parts: string[]): string =>
  createHash("sha256").update(parts.join("\0")).digest("hex");

const cut = (text: string, length: number): string =>
  text.length <= length ? text : `${text.slice(0, length - 3)}...`;

/** the first line stands in for a missing title */
export function titled(title: string, text: string): { title: string; body: string } | null {
  const own = title.trim();
  const body = text.trim();
  if (own !== "") return { title: cut(own, MAX_TITLE), body: body.slice(0, MAX_BODY) };
  const first = body.split("\n", 1)[0]?.trim() ?? "";
  if (first === "") return null;
  const short = cut(first, TITLE_LENGTH);
  // one short line is a title with nothing under it
  return { title: short, body: short === body ? "" : body.slice(0, MAX_BODY) };
}
