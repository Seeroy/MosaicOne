import { callLine, clipLine, defineTool, ModuleError, type ToolDefinition } from "@mosaic/sdk";
import { z } from "zod";
import { LABELS } from "./call-words.ts";
import { confirmWords } from "./confirm-words.ts";
import type { NotesStore } from "./notes-store.ts";
import { CreateInput, Id, UpdateInput } from "./schemas.ts";

class NoteNotFound extends ModuleError {
  constructor() {
    super("NOTE_NOT_FOUND", {}, "Note not found: look it up with notes.search");
  }
}

const preview = (text: string, length = 80): string => clipLine(text, length);

export function noteTools(store: NotesStore): ToolDefinition[] {
  const titleOf = async (userId: string, id: string): Promise<string> => {
    const note = await store.get(userId, id);
    if (!note) throw new NoteNotFound();
    return note.title;
  };

  const search = defineTool({
    name: "notes.search",
    label: LABELS.search,
    summary: ({ input, ctx: run }) => {
      const words = input.query || input.tag;
      return callLine(words ? LABELS.search : LABELS.latest, run.locale, words);
    },
    description:
      "Find notes by words in the title or text; without a query lists the newest, pinned first. Returns id, title and the start of the text",
    kind: "read",
    lookup: true,
    input: z.object({
      query: z.string().max(200).optional(),
      tag: z.string().max(30).optional().describe("Only the notes filed under this tag"),
      archived: z.boolean().default(false).describe("Look in the archive instead"),
      limit: z.number().int().min(1).max(50).default(20),
    }),
    run: async ({ input, ctx: run }) => ({
      notes: await store.list(run.userId, {
        query: input.query,
        tag: input.tag,
        archived: input.archived,
        limit: input.limit,
      }),
    }),
  });

  const get = defineTool({
    name: "notes.get",
    label: LABELS.get,
    summary: async ({ input, ctx: run }) =>
      callLine(LABELS.get, run.locale, await titleOf(run.userId, input.id)),
    description:
      "Read one note in full, with the names and artifact ids of the files attached to it",
    kind: "read",
    lookup: true,
    input: z.object({ id: Id }),
    run: async ({ input, ctx: run }) => {
      const note = await store.get(run.userId, input.id);
      if (!note) throw new NoteNotFound();
      return { ...note, attachments: await store.attachments(run.userId, note.id) };
    },
  });

  const create = defineTool({
    name: "notes.create",
    label: LABELS.create,
    summary: ({ input, ctx: run }) => callLine(LABELS.create, run.locale, input.title),
    description: "Save a new note. Runs at once and can be undone for ten minutes",
    kind: "write",
    reversible: true,
    input: CreateInput,
    run: async ({ input, ctx: run }) => {
      const note = await store.create(run.userId, input);
      return { id: note.id, title: note.title };
    },
    undo: async ({ input, ctx: run }) => {
      const id = await store.newestLike(run.userId, input.title, input.body);
      return { removed: id !== null && (await store.remove(run.userId, id)) };
    },
  });

  const update = defineTool({
    name: "notes.update",
    label: LABELS.update,
    summary: async ({ input, ctx: run }) =>
      callLine(LABELS.update, run.locale, await titleOf(run.userId, input.id)),
    description:
      "Change the title, the text or the pin of a note. The body replaces the old text, so read the note first",
    kind: "write",
    input: UpdateInput,
    preview: async ({ input, ctx: run }) => {
      const note = await store.get(run.userId, input.id);
      if (!note) throw new NoteNotFound();
      const words = confirmWords(run.locale);
      const rows = [{ label: words.note, value: preview(note.title) }];
      if (input.title !== undefined)
        rows.push({ label: words.newTitle, value: preview(input.title) });
      if (input.body !== undefined)
        rows.push({ label: words.newText, value: preview(input.body, 160) });
      if (input.tags !== undefined)
        rows.push({ label: words.tags, value: input.tags.join(", ") || words.no });
      if (input.pinned !== undefined)
        rows.push({ label: words.pinned, value: input.pinned ? words.yes : words.no });
      return { kind: "properties", rows };
    },
    run: async ({ input, ctx: run }) => {
      const { id, ...changes } = input;
      const note = await store.update(run.userId, id, changes);
      if (!note) throw new NoteNotFound();
      return { id: note.id, title: note.title };
    },
  });

  const archive = defineTool({
    name: "notes.archive",
    label: LABELS.archive,
    summary: async ({ input, ctx: run }) =>
      callLine(
        input.archived ? LABELS.archive : LABELS.unarchive,
        run.locale,
        await titleOf(run.userId, input.id),
      ),
    description: "Put a note into the archive or bring it back. Runs at once and can be undone",
    kind: "write",
    reversible: true,
    input: z.object({ id: Id, archived: z.boolean().default(true) }),
    run: async ({ input, ctx: run }) => {
      const note = await store.setArchived(run.userId, input.id, input.archived);
      if (!note) throw new NoteNotFound();
      return { id: note.id, archived: note.archived };
    },
    undo: async ({ input, ctx: run }) => ({
      restored: (await store.setArchived(run.userId, input.id, !input.archived)) !== null,
    }),
  });

  const remove = defineTool({
    name: "notes.delete",
    label: LABELS.remove,
    summary: async ({ input, ctx: run }) =>
      callLine(LABELS.remove, run.locale, await titleOf(run.userId, input.id)),
    description:
      "Delete a note for good. Always asks the owner first; prefer notes.archive when unsure",
    kind: "destructive",
    input: z.object({ id: Id }),
    preview: async ({ input, ctx: run }) => {
      const note = await store.get(run.userId, input.id);
      if (!note) throw new NoteNotFound();
      return { kind: "summary", text: confirmWords(run.locale).remove(preview(note.title)) };
    },
    run: async ({ input, ctx: run }) => ({ deleted: await store.remove(run.userId, input.id) }),
  });

  return [search, get, create, update, archive, remove];
}
