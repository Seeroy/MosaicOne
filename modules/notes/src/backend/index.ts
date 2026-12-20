import { defineBackend } from "@mosaic/sdk";
import { noteAsks, noteExpectations } from "./asks.ts";
import { notesBrief } from "./brief.ts";
import { registerImports } from "./import/import-feature.ts";
import { taggedNotes } from "./knowledge.ts";
import { linkableNotes } from "./linkable.ts";
import { createNotesStore, type NotesDb } from "./notes-store.ts";
import { noteRoutes } from "./routes.ts";
import { createSharedNotes } from "./shared-notes.ts";
import { sharedRoutes } from "./shared-routes.ts";
import { sharedSearch } from "./shared-search.ts";
import { sharedTools } from "./shared-tools.ts";
import { sharedNote } from "./sharing.ts";
import { sourceExports } from "./source-exports.ts";
import { sourceRoutes } from "./source-routes.ts";
import { noteSources } from "./source-store.ts";
import { noteTools } from "./tools.ts";
import { notesViews } from "./views.ts";

export default defineBackend({
  activate(ctx) {
    const db = ctx.db<NotesDb>();
    const store = createNotesStore(db, (userId, id) => ctx.shares.end(userId, "note", id));
    const sources = noteSources(db);
    const shared = createSharedNotes(ctx.shares);
    ctx.tools.register([...noteTools(store), ...sharedTools(shared)]);
    ctx.shares.register(sharedNote(db));
    ctx.search.register(sharedSearch(shared));
    ctx.views.register(notesViews(store));
    ctx.knowledge.register(taggedNotes(store));
    ctx.links.register(linkableNotes(store));
    ctx.brief.register(notesBrief(store));
    ctx.asks.register(noteAsks);
    ctx.asks.expect(noteExpectations(store));
    ctx.exports.register(
      sourceExports(sources, (userId, action, details) => ctx.audit.note(userId, action, details)),
    );
    ctx.http.routes([
      ...noteRoutes(store),
      ...sharedRoutes(shared),
      ...sourceRoutes(ctx, sources),
      ...registerImports(ctx),
    ]);
  },
});
