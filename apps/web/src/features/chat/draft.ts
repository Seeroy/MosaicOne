// unsent text, kept in this browser per conversation

export interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PREFIX = "mosaic.draft.";

const keyOf = (conversationId: string): string => `${PREFIX}${conversationId}`;

// full or blocked storage loses the draft but never breaks typing
export function readDraft(storage: DraftStorage, conversationId: string): string {
  try {
    return storage.getItem(keyOf(conversationId)) ?? "";
  } catch {
    return "";
  }
}

export function writeDraft(storage: DraftStorage, conversationId: string, text: string): void {
  try {
    if (text.trim() === "") storage.removeItem(keyOf(conversationId));
    else storage.setItem(keyOf(conversationId), text);
  } catch {
    // nothing to do: the text stays on screen
  }
}

/** Called on sign out */
export function forgetDrafts(storage: Pick<Storage, "length" | "key" | "removeItem">): void {
  try {
    const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index));
    for (const key of keys) if (key?.startsWith(PREFIX)) storage.removeItem(key);
  } catch {
    // a forbidden storage holds no drafts
  }
}
