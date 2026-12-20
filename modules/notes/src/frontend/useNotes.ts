import { useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { useCallback, useEffect, useRef, useState } from "react";
import { NoteListSchema, NoteSchema, type NoteSummary } from "./notes-api.ts";
import type { Strings } from "./strings.ts";

const SEARCH_DELAY_MS = 250;

/** The notes of a shelf that match what is searched, and the writes made from their cards */
export function useNotes(archived: boolean, query: string, t: Strings) {
  const api = useModuleApi();
  const toast = useToast();
  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  // a slow answer of an older search must not replace the answer of a newer one
  const asked = useRef(0);
  const load = useCallback(async (): Promise<void> => {
    const turn = ++asked.current;
    try {
      const list = await api.get("/notes", NoteListSchema, {
        archived: String(archived),
        ...(query.trim() !== "" && { q: query.trim() }),
      });
      if (turn !== asked.current) return;
      setNotes(list.notes);
      setFailed(false);
    } catch {
      if (turn === asked.current) setFailed(true);
    } finally {
      if (turn === asked.current) setLoading(false);
    }
  }, [api, archived, query]);

  // the search waits for a pause in typing, so one keystroke is not one request
  useEffect(() => {
    const timer = setTimeout(() => void load(), query === "" ? 0 : SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [load, query]);

  const change = async (
    id: string,
    body: { pinned?: boolean; archived?: boolean },
  ): Promise<boolean> => {
    try {
      await api.send("PATCH", "/note", NoteSchema, { query: { id }, body });
      return true;
    } catch (error: unknown) {
      toast.fail(error);
      return false;
    } finally {
      await load();
    }
  };

  const shelve = async (note: NoteSummary): Promise<void> => {
    if (await change(note.id, { archived: !note.archived }))
      toast.show(note.archived ? t.restored : t.shelved, {
        undo: () => void change(note.id, { archived: note.archived }),
      });
  };

  return { notes, loading, failed, load, change, shelve };
}
