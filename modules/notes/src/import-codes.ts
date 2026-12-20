// shared by the backend and the screen: each code has a title, an explanation and an action in `locales`

export const IMPORT_SOURCES = ["keep", "telegram"] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

export const IMPORT_STATUSES = [
  "uploading",
  "queued",
  "ready",
  "applying",
  "done",
  "failed",
] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];

export const IMPORT_ERRORS = [
  "NOTES_IMPORT_UNREADABLE",
  "NOTES_IMPORT_UNSAFE_ARCHIVE",
  "NOTES_IMPORT_TOO_LARGE",
  "NOTES_IMPORT_NOTHING",
  "NOTES_IMPORT_WRONG_CHAT",
  "NOTES_IMPORT_INCOMPLETE",
  "NOTES_IMPORT_BUSY",
  "NOTES_IMPORT_STATE",
  "NOTES_IMPORT_FAILED",
] as const;
export type ImportErrorCode = (typeof IMPORT_ERRORS)[number];

export const MAX_FILE_BYTES = 100 * 1024 * 1024;
/** one piece of an upload; as base64 in JSON it stays well under what the api takes in one request */
export const CHUNK_BYTES = 3 * 1024 * 1024;
