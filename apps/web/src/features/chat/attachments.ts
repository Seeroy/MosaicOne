// client side checks, the server repeats them (packages/media)

/** Keep in sync with MAX_ATTACHMENT_BYTES and MAX_ATTACHMENTS_PER_MESSAGE of @mosaic/media */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_FILES = 6;

export type FileProblem = "tooLarge" | "tooMany" | "empty";

/** null if the file is fine */
export function fileProblem(file: { size: number }, alreadyAttached: number): FileProblem | null {
  if (alreadyAttached >= MAX_FILES) return "tooMany";
  if (file.size === 0) return "empty";
  if (file.size > MAX_FILE_BYTES) return "tooLarge";
  return null;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
