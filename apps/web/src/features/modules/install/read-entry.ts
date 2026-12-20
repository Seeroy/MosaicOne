import { downloadCatalogPackage, reviewModulePackage } from "@mosaic/api-client";
import { type Problem, toProblem } from "@/shared/api/problem";
import { toBase64 } from "@/shared/files/to-base64.ts";
import type { Entry, PackageSource } from "./model.ts";

/** the limit the api puts on a package, refused here so a huge file is never encoded */
const MAX_PACKAGE_BYTES = 25 * 1024 * 1024;

/** the server fetches the package first, at worst twice */
const DOWNLOAD_TIMEOUT_MS = 120_000;

const LOOKS_LIKE_PACKAGE = /\.(mosaicmod|zip)$/i;

type Read = { archiveBase64: string } | { problem: Problem };

/** A file that cannot be a package gets its explanation instead of failing the batch */
async function readFile(file: File): Promise<Read> {
  if (!LOOKS_LIKE_PACKAGE.test(file.name)) return { problem: { code: "MODULE_PACKAGE_INVALID" } };
  if (file.size > MAX_PACKAGE_BYTES) return { problem: { code: "PAYLOAD_TOO_LARGE" } };
  try {
    return { archiveBase64: await toBase64(file) };
  } catch {
    // a dropped folder reads as a file and fails here
    return { problem: { code: "MODULE_PACKAGE_INVALID" } };
  }
}

async function readSource(source: PackageSource, signal: AbortSignal): Promise<Read> {
  if (source.kind === "file") return readFile(source.file);
  const { slug } = source;
  try {
    const { data } = await downloadCatalogPackage({
      path: { slug },
      signal,
      throwOnError: true,
      timeout: DOWNLOAD_TIMEOUT_MS,
      retry: 0,
    });
    return data;
  } catch (error: unknown) {
    return { problem: toProblem(error) };
  }
}

export async function readEntry(
  key: string,
  source: PackageSource,
  signal: AbortSignal,
): Promise<Entry> {
  const head = { key, fileName: source.name };
  const read = await readSource(source, signal);
  if ("problem" in read) return { ...head, kind: "rejected", problem: read.problem };
  const { archiveBase64 } = read;
  try {
    const { data } = await reviewModulePackage({
      body: { archiveBase64 },
      signal,
      throwOnError: true,
    });
    return { ...head, kind: "ready", archiveBase64, review: data };
  } catch (error: unknown) {
    return { ...head, kind: "rejected", problem: toProblem(error) };
  }
}
