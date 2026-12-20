import { unzipSync } from "fflate";
import { ImportProblem } from "./problem.ts";

export interface ArchiveLimits {
  /** entries of any kind the archive may list */
  entries: number;
  /** one unpacked file the reader wants; a bigger one is left packed and counted */
  entryBytes: number;
  /** everything the reader unpacks together */
  totalBytes: number;
}

export interface Unpacked {
  files: Array<{ name: string; data: Uint8Array }>;
  /** wanted files that were too big to unpack */
  oversized: number;
}

/** nothing is written to disk, but an archive with such a path is hostile */
export const isUnsafePath = (name: string): boolean =>
  name.startsWith("/") ||
  name.includes("\\") ||
  name.includes("\0") ||
  /^[A-Za-z]:/.test(name) ||
  name.split("/").includes("..");

export const looksLikeZip = (bytes: Uint8Array): boolean =>
  bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 3 || bytes[2] === 5);

/** limits are checked on declared sizes before inflating and fflate never exceeds them, so bombs fail */
export function unpack(
  bytes: Uint8Array,
  wanted: (name: string) => boolean,
  limits: ArchiveLimits,
): Unpacked {
  let seen = 0;
  let total = 0;
  let oversized = 0;
  try {
    const files = unzipSync(bytes, {
      filter: (file) => {
        seen += 1;
        if (seen > limits.entries) throw new ImportProblem("NOTES_IMPORT_TOO_LARGE");
        if (isUnsafePath(file.name)) throw new ImportProblem("NOTES_IMPORT_UNSAFE_ARCHIVE");
        if (!wanted(file.name)) return false;
        // a stored entry is copied at its packed size, whatever it declares
        const size = Math.max(file.size, file.originalSize);
        if (size > limits.entryBytes) {
          oversized += 1;
          return false;
        }
        total += size;
        if (total > limits.totalBytes) throw new ImportProblem("NOTES_IMPORT_TOO_LARGE");
        return true;
      },
    });
    return { files: Object.entries(files).map(([name, data]) => ({ name, data })), oversized };
  } catch (error: unknown) {
    if (error instanceof ImportProblem) throw error;
    throw new ImportProblem("NOTES_IMPORT_UNREADABLE");
  }
}
