import { AppError } from "@mosaic/core";
import { unzipSync } from "fflate";
import { ExtensionErrors, skillInvalid } from "./errors.ts";
import { parseSkillHeader, type SkillHeader } from "./frontmatter.ts";

export const MAX_SKILL_BYTES = 10 * 1024 * 1024;
export const MAX_SKILL_FILES = 200;
export const SKILL_FILE = "SKILL.md";
const MAX_PATH_CHARS = 200;

/** A skill read from somewhere and checked, not yet written to disk */
export interface SkillBundle {
  header: SkillHeader;
  /** relative paths with forward slashes, SKILL.md among them */
  files: Map<string, Uint8Array>;
}

const tooLarge = (): AppError =>
  new AppError(ExtensionErrors.SKILL_TOO_LARGE, {
    detail: `A skill holds at most ${MAX_SKILL_FILES} files and ${MAX_SKILL_BYTES / 1024 / 1024} MB`,
  });

/** A path that stays inside the folder of the skill; anything else is refused, not repaired */
export function safePath(path: string): string {
  const parts = path.split("/");
  const bad =
    path.length === 0 ||
    path.length > MAX_PATH_CHARS ||
    path.includes("\\") ||
    path.includes("\0") ||
    path.startsWith("/") ||
    /^[A-Za-z]:/.test(path) ||
    parts.some((part) => part === "" || part === "." || part === "..");
  if (bad) throw skillInvalid(`The path ${JSON.stringify(path.slice(0, 80))} is not allowed`);
  return path;
}

export function checkSize(count: number, bytes: number): void {
  if (count > MAX_SKILL_FILES || bytes > MAX_SKILL_BYTES) throw tooLarge();
}

export function skillBundle(files: Map<string, Uint8Array>): SkillBundle {
  let bytes = 0;
  for (const [path, content] of files) {
    safePath(path);
    bytes += content.byteLength;
  }
  checkSize(files.size, bytes);
  const main = files.get(SKILL_FILE);
  if (!main) throw skillInvalid(`There is no ${SKILL_FILE} in the skill`);
  return { header: parseSkillHeader(new TextDecoder().decode(main)), files };
}

const UNIX = 3;
const TYPE_MASK = 0o170000;
const SYMLINK = 0o120000;
const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;

// fflate does not tell the unix mode, so links are found in the central directory of the archive
function hasSymlink(bytes: Uint8Array): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== END_OF_DIRECTORY) end -= 1;
  if (end < 0) return false;
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  for (let index = 0; index < count && at + 46 <= bytes.byteLength; index += 1) {
    if (view.getUint32(at, true) !== DIRECTORY_ENTRY) break;
    const host = view.getUint8(at + 5);
    const mode = view.getUint32(at + 38, true) >>> 16;
    if (host === UNIX && (mode & TYPE_MASK) === SYMLINK) return true;
    at +=
      46 +
      view.getUint16(at + 28, true) +
      view.getUint16(at + 30, true) +
      view.getUint16(at + 32, true);
  }
  return false;
}

const isNoise = (path: string): boolean =>
  path.endsWith("/") || path.startsWith("__MACOSX/") || path.split("/").includes(".DS_Store");

function unzip(bytes: Uint8Array): Record<string, Uint8Array> {
  let count = 0;
  let total = 0;
  try {
    return unzipSync(bytes, {
      // the sizes are checked before a byte is inflated
      filter: (file) => {
        if (isNoise(file.name)) return false;
        count += 1;
        // a stored entry is copied at its packed size, whatever it declares
        total += Math.max(file.size, file.originalSize);
        checkSize(count, total);
        return true;
      },
    });
  } catch (error: unknown) {
    if (error instanceof AppError) throw error;
    throw skillInvalid("The archive cannot be read");
  }
}

/** A zip of a skill folder: SKILL.md at the top or inside the only folder */
export function bundleFromZip(bytes: Uint8Array): SkillBundle {
  if (bytes.byteLength > MAX_SKILL_BYTES) throw tooLarge();
  if (hasSymlink(bytes)) throw skillInvalid("Links are not allowed in a skill");
  const entries = Object.entries(unzip(bytes)).map(
    ([path, content]) => [safePath(path), content] as const,
  );
  const main = entries
    .map(([path]) => path)
    .filter((path) => path === SKILL_FILE || path.endsWith(`/${SKILL_FILE}`))
    .toSorted((a, b) => a.split("/").length - b.split("/").length)[0];
  if (main === undefined || main.split("/").length > 2) {
    throw skillInvalid(`There is no ${SKILL_FILE} at the top of the archive`);
  }
  const root = main.slice(0, -SKILL_FILE.length);
  return skillBundle(
    new Map(
      entries
        .filter(([path]) => path.startsWith(root))
        .map(([path, content]) => [path.slice(root.length), content]),
    ),
  );
}

export const bundleFromMarkdown = (bytes: Uint8Array): SkillBundle =>
  skillBundle(new Map([[SKILL_FILE, bytes]]));
