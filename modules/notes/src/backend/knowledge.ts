import type { KnowledgeProvider } from "@mosaic/sdk";
import type { NotesStore } from "./notes-store.ts";

/** What the assistant reads when it is asked about the notes filed under a tag */
export const taggedNotes = (store: NotesStore): KnowledgeProvider => ({
  id: "tagged",
  records: async ({ userId, tag, words, limit }) => {
    const { notes, total } = await store.tagged(userId, tag, { words, limit });
    return {
      records: notes.map((note) => ({
        id: note.id,
        title: note.title,
        text: note.body,
        path: `/m/notes/${note.id}`,
      })),
      total,
    };
  },
});
