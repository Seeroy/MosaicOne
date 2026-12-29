import { likePattern } from "@mosaic/sdk";
import type { Generated, Kysely, Selectable } from "kysely";
import { cleanTags } from "./tags.ts";

export interface NotesDb {
  note_attachment: { note_id: string; artifact_id: string; name: string; position: number };
  note: {
    id: Generated<string>;
    user_id: string;
    title: string;
    body: Generated<string>;
    pinned: Generated<boolean>;
    tags: Generated<string[]>;
    archived_at: Date | null;
    /** `<module>/<entity>` of the record of another module the note was written for */
    source_type: Generated<string | null>;
    source_id: Generated<string | null>;
    source_label: Generated<string | null>;
    source_key: Generated<string | null>;
    created_at: Generated<Date>;
    updated_at: Generated<Date>;
  };
}

export interface NoteRow {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  tags: string[];
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface NoteSummary {
  id: string;
  title: string;
  /** the start of the body, enough to recognise a note in a list without sending all of it */
  snippet: string;
  /** a longer start, with its line breaks, for the cards of the screen */
  preview?: string;
  pinned: boolean;
  tags: string[];
  archived: boolean;
  updatedAt: Date;
}

const SNIPPET_LENGTH = 160;
const PREVIEW_LENGTH = 700;
const COLUMNS = [
  "id",
  "title",
  "body",
  "pinned",
  "tags",
  "archived_at",
  "created_at",
  "updated_at",
] as const;

type Stored = Pick<Selectable<NotesDb["note"]>, (typeof COLUMNS)[number]>;

const toRow = (stored: Stored): NoteRow => ({
  id: stored.id,
  title: stored.title,
  body: stored.body,
  pinned: stored.pinned,
  tags: stored.tags,
  archived: stored.archived_at !== null,
  createdAt: stored.created_at,
  updatedAt: stored.updated_at,
});

const summaryOf = (row: NoteRow, preview = false): NoteSummary => ({
  id: row.id,
  title: row.title,
  snippet: row.body.slice(0, SNIPPET_LENGTH),
  ...(preview && { preview: row.body.slice(0, PREVIEW_LENGTH) }),
  pinned: row.pinned,
  tags: row.tags,
  archived: row.archived,
  updatedAt: row.updatedAt,
});

/** `removed` runs once a note is gone, so its grants go with it */
export function createNotesStore(
  db: Kysely<NotesDb>,
  removed: (userId: string, id: string) => Promise<void> = async () => {},
) {
  return {
    /** titles of the notes written since an instant, the oldest first */
    async createdSince(userId: string, from: Date, limit: number): Promise<string[]> {
      const rows = await db
        .selectFrom("note")
        .select("title")
        .where("user_id", "=", userId)
        .where("archived_at", "is", null)
        .where("created_at", ">=", from)
        .orderBy("created_at", "asc")
        .limit(limit)
        .execute();
      return rows.map((row) => row.title);
    },

    async list(
      userId: string,
      options: {
        query?: string | undefined;
        tag?: string | undefined;
        archived: boolean;
        preview?: boolean;
        limit: number;
      },
    ): Promise<NoteSummary[]> {
      let query = db
        .selectFrom("note")
        .select(COLUMNS)
        .where("user_id", "=", userId)
        .where("archived_at", options.archived ? "is not" : "is", null);
      const [tag] = cleanTags([options.tag ?? ""]);
      if (tag !== undefined) query = query.where((eb) => eb(eb.val(tag), "=", eb.fn.any("tags")));
      const text = options.query?.trim();
      if (text) {
        const pattern = likePattern(text);
        query = query.where((eb) =>
          eb.or([eb("title", "ilike", pattern), eb("body", "ilike", pattern)]),
        );
      }
      const rows = await query
        .orderBy("pinned", "desc")
        .orderBy("updated_at", "desc")
        .limit(options.limit)
        .execute();
      return rows.map((stored) => summaryOf(toRow(stored), options.preview));
    },

    /** the notes filed under a tag, archived ones left out; with words only those that hold any of them */
    async tagged(
      userId: string,
      tag: string,
      options: { words: readonly string[]; limit: number },
    ): Promise<{ notes: NoteRow[]; total: number }> {
      const [clean] = cleanTags([tag]);
      if (clean === undefined) return { notes: [], total: 0 };
      let query = db
        .selectFrom("note")
        .where("user_id", "=", userId)
        .where("archived_at", "is", null)
        .where((eb) => eb(eb.val(clean), "=", eb.fn.any("tags")));
      if (options.words.length > 0) {
        const patterns = options.words.map(likePattern);
        query = query.where((eb) =>
          eb.or(
            patterns.flatMap((pattern) => [
              eb("title", "ilike", pattern),
              eb("body", "ilike", pattern),
            ]),
          ),
        );
      }
      const [rows, counted] = await Promise.all([
        query.select(COLUMNS).orderBy("updated_at", "desc").limit(options.limit).execute(),
        query.select((eb) => eb.fn.countAll().as("total")).executeTakeFirstOrThrow(),
      ]);
      return { notes: rows.map(toRow), total: Number(counted.total) };
    },

    /** the owner's notes among these ids, shaped like those of a list */
    async byIds(userId: string, ids: readonly string[]): Promise<NoteSummary[]> {
      if (ids.length === 0) return [];
      const rows = await db
        .selectFrom("note")
        .select(COLUMNS)
        .where("user_id", "=", userId)
        .where("id", "in", ids)
        .execute();
      return rows.map((stored) => summaryOf(toRow(stored)));
    },

    /** the texts of the owner's notes among these ids */
    async bodies(userId: string, ids: readonly string[]): Promise<Map<string, string>> {
      if (ids.length === 0) return new Map();
      const rows = await db
        .selectFrom("note")
        .select(["id", "body"])
        .where("user_id", "=", userId)
        .where("id", "in", ids)
        .execute();
      return new Map(rows.map((row) => [row.id, row.body]));
    },

    /** the artifacts attached to each of the owner's notes among these ids */
    async attached(userId: string, ids: readonly string[]): Promise<Map<string, string[]>> {
      if (ids.length === 0) return new Map();
      const rows = await db
        .selectFrom("note_attachment")
        .innerJoin("note", "note.id", "note_attachment.note_id")
        .select(["note_attachment.note_id", "note_attachment.artifact_id"])
        .where("note.user_id", "=", userId)
        .where("note.id", "in", ids)
        .orderBy("note_attachment.position")
        .execute();
      const found = new Map<string, string[]>();
      for (const row of rows) {
        found.set(row.note_id, [...(found.get(row.note_id) ?? []), row.artifact_id]);
      }
      return found;
    },

    async get(userId: string, id: string): Promise<NoteRow | null> {
      const stored = await db
        .selectFrom("note")
        .select(COLUMNS)
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return stored ? toRow(stored) : null;
    },

    /** the files of a note, kept in the artifact library */
    async attachments(
      userId: string,
      noteId: string,
    ): Promise<Array<{ artifactId: string; name: string }>> {
      const rows = await db
        .selectFrom("note_attachment")
        .innerJoin("note", "note.id", "note_attachment.note_id")
        .select(["note_attachment.artifact_id", "note_attachment.name"])
        .where("note.user_id", "=", userId)
        .where("note.id", "=", noteId)
        .orderBy("note_attachment.position")
        .execute();
      return rows.map((row) => ({ artifactId: row.artifact_id, name: row.name }));
    },

    async create(
      userId: string,
      input: { title: string; body: string; pinned: boolean; tags?: readonly string[] | undefined },
    ): Promise<NoteRow> {
      const stored = await db
        .insertInto("note")
        .values({
          user_id: userId,
          title: input.title,
          body: input.body,
          pinned: input.pinned,
          tags: cleanTags(input.tags ?? []),
        })
        .returning(COLUMNS)
        .executeTakeFirstOrThrow();
      return toRow(stored);
    },

    async update(
      userId: string,
      id: string,
      changes: {
        title?: string | undefined;
        body?: string | undefined;
        pinned?: boolean | undefined;
        tags?: readonly string[] | undefined;
      },
    ): Promise<NoteRow | null> {
      const stored = await db
        .updateTable("note")
        .set({
          ...(changes.title !== undefined && { title: changes.title }),
          ...(changes.body !== undefined && { body: changes.body }),
          ...(changes.pinned !== undefined && { pinned: changes.pinned }),
          ...(changes.tags !== undefined && { tags: cleanTags(changes.tags) }),
          updated_at: new Date(),
        })
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .returning(COLUMNS)
        .executeTakeFirst();
      return stored ? toRow(stored) : null;
    },

    async setArchived(userId: string, id: string, archived: boolean): Promise<NoteRow | null> {
      const stored = await db
        .updateTable("note")
        .set({ archived_at: archived ? new Date() : null })
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .returning(COLUMNS)
        .executeTakeFirst();
      return stored ? toRow(stored) : null;
    },

    async remove(userId: string, id: string): Promise<boolean> {
      const result = await db
        .deleteFrom("note")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      const gone = result.numDeletedRows > 0n;
      if (gone) await removed(userId, id);
      return gone;
    },

    /** The newest note with exactly this content: how a reversible create finds what it made */
    async newestLike(userId: string, title: string, body: string): Promise<string | null> {
      const found = await db
        .selectFrom("note")
        .select("id")
        .where("user_id", "=", userId)
        .where("title", "=", title)
        .where("body", "=", body)
        .orderBy("created_at", "desc")
        .executeTakeFirst();
      return found?.id ?? null;
    },
  };
}
export type NotesStore = ReturnType<typeof createNotesStore>;
