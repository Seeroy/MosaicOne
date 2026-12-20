/** Every bound of an HTML widget and of the storage of a page (ADR-0055) */
export const PAGE_LIMITS = {
  /** HTML widgets of the owner */
  widgets: 12,
  sources: 4,
  /** characters of all the answers of one reading, as JSON */
  dataChars: 256_000,
  keys: 64,
  /** bytes of one value, as JSON */
  valueBytes: 16_384,
  /** bytes of the keys and values of one scope of one page */
  storageBytes: 65_536,
} as const;

export const PAGE_KEY = /^[A-Za-z0-9_.-]{1,64}$/;
