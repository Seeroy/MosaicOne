import type { ModuleShares, OpenedShare, ShareLevel } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import type { NotesDb } from "./notes-store.ts";

// notes others shared, named with their owner; files, tags, pin and source stay with the owner (ADR-0079)

export interface SharedNote {
  id: string;
  title: string;
  body: string;
  /** whose note it is */
  owner: string;
  /** what the user may do with it */
  level: ShareLevel;
  updatedAt: Date;
}

export interface SharedNoteSummary {
  id: string;
  title: string;
  snippet: string;
  owner: string;
  level: ShareLevel;
  updatedAt: Date;
}

const SNIPPET_LENGTH = 160;
const COLUMNS = ["id", "title", "body", "updated_at"] as const;

async function noteOf(shared: OpenedShare, id: string): Promise<SharedNote | null> {
  const db: Kysely<NotesDb> = shared.db<NotesDb>();
  // the opened grant shows the user's own rows beside it, so the owner is named in every filter
  const stored = await db
    .selectFrom("note")
    .select(COLUMNS)
    .where("user_id", "=", shared.ownerId)
    .where("id", "=", id)
    .executeTakeFirst();
  if (!stored) return null;
  return {
    id: stored.id,
    title: stored.title,
    body: stored.body,
    owner: shared.ownerName,
    level: shared.level,
    updatedAt: stored.updated_at,
  };
}

const summaryOf = (note: SharedNote): SharedNoteSummary => ({
  id: note.id,
  title: note.title,
  snippet: note.body.slice(0, SNIPPET_LENGTH),
  owner: note.owner,
  level: note.level,
  updatedAt: note.updatedAt,
});

export function createSharedNotes(shares: ModuleShares) {
  /** the notes others opened to the user, newest first */
  const list = async (userId: string): Promise<SharedNoteSummary[]> => {
    const found: SharedNote[] = [];
    for (const { id } of await shares.received(userId, "note")) {
      const shared = await shares.open(userId, "note", id);
      const note = shared && (await noteOf(shared, id));
      if (note) found.push(note);
    }
    return found.toSorted((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()).map(summaryOf);
  };

  /** null when it is not shared with the user, or not any more */
  const get = async (userId: string, id: string): Promise<SharedNote | null> => {
    const shared = await shares.open(userId, "note", id);
    return shared ? noteOf(shared, id) : null;
  };

  /** the notes of received grants whose title or text holds the words, for the search of the hub */
  const matching = async (
    userId: string,
    words: string,
    limit: number,
  ): Promise<SharedNoteSummary[]> => {
    const needle = words.trim().toLowerCase();
    if (needle === "") return [];
    const found: SharedNoteSummary[] = [];
    for (const { id } of await shares.received(userId, "note")) {
      const note = await get(userId, id);
      if (
        note &&
        (note.title.toLowerCase().includes(needle) || note.body.toLowerCase().includes(needle))
      )
        found.push(summaryOf(note));
      if (found.length >= limit) break;
    }
    return found;
  };

  /** the writer's change of the text; `SHARE_READ_ONLY` when the grant only reads, null when it is gone */
  const change = async (
    userId: string,
    id: string,
    changes: { title?: string | undefined; body?: string | undefined },
  ): Promise<SharedNote | null> => {
    const shared = await shares.open(userId, "note", id, "write");
    if (!shared) return null;
    const stored = await shared
      .db<NotesDb>()
      .updateTable("note")
      .set({
        ...(changes.title !== undefined && { title: changes.title }),
        ...(changes.body !== undefined && { body: changes.body }),
        updated_at: new Date(),
      })
      .where("user_id", "=", shared.ownerId)
      .where("id", "=", id)
      .returning(COLUMNS)
      .executeTakeFirst();
    if (!stored) return null;
    await shared.log("note.shared_edit", { noteId: id });
    return {
      id: stored.id,
      title: stored.title,
      body: stored.body,
      owner: shared.ownerName,
      level: shared.level,
      updatedAt: stored.updated_at,
    };
  };

  return { list, get, matching, change };
}

export type SharedNotes = ReturnType<typeof createSharedNotes>;
