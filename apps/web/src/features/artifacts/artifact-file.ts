import type { Problem } from "@/shared/api/problem";

/** Keep in sync with MAX_ARTIFACT_BYTES of @mosaic/artifacts */
export const MAX_ARTIFACT_FILE_BYTES = 25 * 1024 * 1024;

/** Refused before reading, a huge file would not even fit into a request */
export function artifactFileProblem(file: { size: number }): Problem | null {
  return file.size > MAX_ARTIFACT_FILE_BYTES ? { code: "ARTIFACT_TOO_LARGE" } : null;
}
