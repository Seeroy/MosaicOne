import { type EntityRef, type ExportHandler, refType } from "@mosaic/sdk";
import { CreateForArgs, ListForArgs, RemoveForArgs } from "./source-schemas.ts";
import type { NoteSource, NoteSources } from "./source-store.ts";

type Note = (userId: string, action: string, details: Record<string, string>) => Promise<void>;

/** A module manages the notes about its own records only: the ones about another's do not exist for it */
const mustOwn = (ref: EntityRef, caller: string): NoteSource => {
  if (ref.module !== caller) throw new Error(`${caller} does not own ${ref.module}`);
  return { type: refType(ref.module, ref.entity), id: ref.id };
};

/** `createFor`, `listFor` and `removeFor`: the notes of a record of another module */
export function sourceExports(sources: NoteSources, note: Note): Record<string, ExportHandler> {
  return {
    createFor: async (args, { userId, caller }) => {
      const { ref, label, ...wanted } = CreateForArgs.parse(args);
      const source = { ...mustOwn(ref, caller), label };
      const made = await sources.ensure(userId, { ...wanted, source });
      if (made.created) await note(userId, "created", { id: made.id, caller, ref: source.type });
      return made;
    },
    listFor: async (args, { userId, caller }) => {
      const { ref } = ListForArgs.parse(args);
      const rows = await sources.list(userId, mustOwn(ref, caller));
      return {
        notes: rows.map((row) => ({
          id: row.id,
          title: row.title,
          updatedAt: row.updated_at.toISOString(),
          archived: row.archived_at !== null,
        })),
      };
    },
    removeFor: async (args, { userId, caller }) => {
      const { ref, id } = RemoveForArgs.parse(args);
      const source = mustOwn(ref, caller);
      const removed = await sources.removeUntouched(userId, source, id);
      if (removed) await note(userId, "deleted", { id, caller, ref: source.type });
      return { removed };
    },
  };
}
