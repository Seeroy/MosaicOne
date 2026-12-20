import type { SearchProvider } from "@mosaic/sdk";
import type { SharedNotes } from "./shared-notes.ts";

/** notes shared with the user, each marked with its owner */
export const sharedSearch = (shared: SharedNotes): SearchProvider => ({
  id: "shared",
  title: "Shared notes",
  search: async ({ userId, query, limit }) =>
    (await shared.matching(userId, query, limit)).map((note) => ({
      id: note.id,
      title: note.title,
      snippet: `${note.owner} · ${note.snippet.replace(/\s+/g, " ").trim()}`,
      path: `/m/notes/shared/${note.id}`,
    })),
});
