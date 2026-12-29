import { clipLine, type LinkableKind, type LinkableRecord, uuidsOf } from "@mosaic/sdk";
import type { NoteSummary, NotesStore } from "./notes-store.ts";

const SUBTITLE = 80;

const record = (note: NoteSummary): LinkableRecord => ({
  id: note.id,
  title: note.title,
  subtitle: clipLine(note.snippet, SUBTITLE),
  muted: note.archived,
});

/** Notes the owner may link to anything; the archive is found only by what is linked already */
export const linkableNotes = (store: NotesStore): LinkableKind => ({
  entity: "note",
  title: { ru: "Заметка", en: "Note" },
  icon: "note",
  resolve: async ({ userId, ids }) => {
    const known = uuidsOf(ids);
    const [notes, bodies, files] = await Promise.all([
      store.byIds(userId, known),
      store.bodies(userId, known),
      store.attached(userId, known),
    ]);
    return notes.map((note) => ({
      ...record(note),
      text: bodies.get(note.id),
      files: files.get(note.id),
    }));
  },
  search: async ({ userId, query, limit }) =>
    (await store.list(userId, { query, archived: false, limit })).map(record),
});
