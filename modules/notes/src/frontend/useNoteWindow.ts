import { useLinkedItem, useModuleApi } from "@mosaic/sdk/frontend";
import { growClose, growOpen } from "@mosaic/ui/lib/grow";
import { useEffect, useRef, useState } from "react";
import type { Editing } from "./NoteDialog.tsx";
import { NoteSchema } from "./notes-api.ts";

/** `/m/notes/<id>` is where a link from the chat or a reminder leads; a card opens above its own shelf */
export function useNoteWindow(address: string, linked: string | undefined) {
  const api = useModuleApi();
  const item = useLinkedItem(address, linked);
  const [editing, setEditing] = useState<Editing | null>(null);
  // read by the effect below without making every edit run it again
  const shown = useRef(editing);
  shown.current = editing;
  const [missing, setMissing] = useState(false);

  // the address decides which note is open, so the Back button closes it
  useEffect(() => {
    const id = item.id;
    if (id === undefined) {
      const current = shown.current;
      if (current !== null && current !== "new")
        growClose(`note-${current.id}`, () => setEditing(null));
      return;
    }
    let gone = false;
    const load = async (): Promise<void> => {
      try {
        const note = await api.get("/note", NoteSchema, { id });
        if (gone) return;
        growOpen(`note-${id}`, () => setEditing(note));
        setMissing(false);
      } catch {
        if (!gone) setMissing(true);
      }
    };
    void load();
    return () => {
      gone = true;
    };
  }, [api, item.id]);

  const close = (): void => {
    if (editing === "new" || item.id === undefined) setEditing(null);
    else item.close();
  };

  return { editing, missing, open: item.open, compose: () => setEditing("new"), close };
}
