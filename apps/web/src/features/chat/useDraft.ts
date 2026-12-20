"use client";

import { useCallback, useEffect, useState } from "react";
import { readDraft, writeDraft } from "./draft.ts";

// mounted fields, so clearing a draft elsewhere clears them too
const fields = new Set<(conversationId: string) => void>();

export const currentDraft = (conversationId: string): string =>
  readDraft(window.localStorage, conversationId);

export function clearDraft(conversationId: string): void {
  writeDraft(window.localStorage, conversationId, "");
  for (const field of fields) field(conversationId);
}

/** Survives leaving the chat and reloading */
export function useDraft(conversationId: string) {
  const [text, setText] = useState("");

  // read after mount, the server has no storage
  useEffect(() => {
    setText(currentDraft(conversationId));
    const emptied = (id: string): void => {
      if (id === conversationId) setText("");
    };
    fields.add(emptied);
    return () => {
      fields.delete(emptied);
    };
  }, [conversationId]);

  const update = useCallback(
    (next: string | ((current: string) => string)): void => {
      setText((current) => {
        const value = typeof next === "string" ? next : next(current);
        writeDraft(window.localStorage, conversationId, value);
        return value;
      });
    },
    [conversationId],
  );
  return [text, update] as const;
}
