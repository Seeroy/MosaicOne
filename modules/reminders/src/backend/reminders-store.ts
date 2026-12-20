import { type EntityRef, likePattern } from "@mosaic/sdk";
import type { Generated, Kysely } from "kysely";

export interface RemindersDb {
  reminder: {
    id: Generated<string>;
    user_id: string;
    text: string;
    at: string;
    time_zone: string;
    rrule: string | null;
    previous_at: string | null;
    ref_module: string | null;
    ref_entity: string | null;
    ref_id: string | null;
    done_at: Date | null;
    snoozed_until: string | null;
    automatic: Generated<boolean>;
    created_at: Generated<Date>;
  };
}

export interface ReminderRow {
  id: string;
  text: string;
  at: string;
  timeZone: string;
  rrule: string | null;
  previousAt: string | null;
  /** the thing the reminder is about, in this module or another */
  ref: EntityRef | null;
  /** made by a module on its own, not asked for by the owner */
  automatic: boolean;
  doneAt: Date | null;
  /** the extra fire of a repeating reminder that was put off */
  snoozedUntil: string | null;
}

export interface ReminderChanges {
  text?: string | undefined;
  at?: string | undefined;
  timeZone?: string | undefined;
  rrule?: string | null | undefined;
  previousAt?: string | null | undefined;
  doneAt?: Date | null | undefined;
  snoozedUntil?: string | null | undefined;
}

const COLUMNS = [
  "id",
  "text",
  "at",
  "time_zone",
  "rrule",
  "previous_at",
  "ref_module",
  "ref_entity",
  "ref_id",
  "done_at",
  "snoozed_until",
  "automatic",
] as const;

type Stored = Pick<
  { [Column in keyof RemindersDb["reminder"]]: Selected<RemindersDb["reminder"][Column]> },
  (typeof COLUMNS)[number]
>;

type Selected<Column> = Column extends Generated<infer Value> ? Value : Column;

const toRow = (stored: Stored): ReminderRow => ({
  id: stored.id,
  text: stored.text,
  at: stored.at,
  timeZone: stored.time_zone,
  rrule: stored.rrule,
  previousAt: stored.previous_at,
  ref:
    stored.ref_module !== null && stored.ref_entity !== null && stored.ref_id !== null
      ? { module: stored.ref_module, entity: stored.ref_entity, id: stored.ref_id }
      : null,
  automatic: stored.automatic,
  doneAt: stored.done_at,
  snoozedUntil: stored.snoozed_until,
});

export function createRemindersStore(db: Kysely<RemindersDb>) {
  const owned = (userId: string) =>
    db.selectFrom("reminder").select(COLUMNS).where("user_id", "=", userId);

  return {
    /** the newest `limit` reminders */
    async list(userId: string, limit = 500): Promise<ReminderRow[]> {
      const rows = await owned(userId).orderBy("created_at", "desc").limit(limit).execute();
      return rows.map(toRow);
    },

    async get(userId: string, id: string): Promise<ReminderRow | null> {
      const stored = await owned(userId).where("id", "=", id).executeTakeFirst();
      return stored ? toRow(stored) : null;
    },

    async byIds(userId: string, ids: readonly string[]): Promise<ReminderRow[]> {
      if (ids.length === 0) return [];
      return (await owned(userId).where("id", "in", ids).execute()).map(toRow);
    },

    /** Reminders with these words in them, done ones last, the newest first */
    async matching(userId: string, text: string, limit: number): Promise<ReminderRow[]> {
      let query = owned(userId);
      if (text.trim()) query = query.where("text", "ilike", likePattern(text.trim()));
      const rows = await query
        .orderBy("done_at", (order) => order.desc().nullsFirst())
        .orderBy("created_at", "desc")
        .limit(limit)
        .execute();
      return rows.map(toRow);
    },

    async create(
      userId: string,
      input: {
        text: string;
        at: string;
        timeZone: string;
        rrule: string | null;
        ref: EntityRef | null;
        automatic: boolean;
      },
    ): Promise<ReminderRow> {
      const stored = await db
        .insertInto("reminder")
        .values({
          user_id: userId,
          text: input.text,
          at: input.at,
          time_zone: input.timeZone,
          rrule: input.rrule,
          previous_at: null,
          ref_module: input.ref?.module ?? null,
          ref_entity: input.ref?.entity ?? null,
          ref_id: input.ref?.id ?? null,
          automatic: input.automatic,
          done_at: null,
          snoozed_until: null,
        })
        .returning(COLUMNS)
        .executeTakeFirstOrThrow();
      return toRow(stored);
    },

    async update(
      userId: string,
      id: string,
      changes: ReminderChanges,
    ): Promise<ReminderRow | null> {
      const stored = await db
        .updateTable("reminder")
        .set({
          ...(changes.text !== undefined && { text: changes.text }),
          ...(changes.at !== undefined && { at: changes.at }),
          ...(changes.timeZone !== undefined && { time_zone: changes.timeZone }),
          ...(changes.rrule !== undefined && { rrule: changes.rrule }),
          ...(changes.previousAt !== undefined && { previous_at: changes.previousAt }),
          ...(changes.doneAt !== undefined && { done_at: changes.doneAt }),
          ...(changes.snoozedUntil !== undefined && { snoozed_until: changes.snoozedUntil }),
        })
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .returning(COLUMNS)
        .executeTakeFirst();
      return stored ? toRow(stored) : null;
    },

    async remove(userId: string, id: string): Promise<boolean> {
      const result = await db
        .deleteFrom("reminder")
        .where("user_id", "=", userId)
        .where("id", "=", id)
        .executeTakeFirst();
      return result.numDeletedRows > 0n;
    },

    /** The newest reminder with exactly this text and time: how a reversible create finds what it made */
    async newestLike(userId: string, text: string, at: string): Promise<string | null> {
      const found = await owned(userId)
        .where("text", "=", text)
        .where("at", "=", at)
        .orderBy("created_at", "desc")
        .executeTakeFirst();
      return found?.id ?? null;
    },

    /** An open reminder about the same thing with the same words, time and repeat */
    async findAbout(
      userId: string,
      input: { ref: EntityRef; text: string; at: string; rrule: string | null },
    ): Promise<string | null> {
      const found = await owned(userId)
        .where("ref_module", "=", input.ref.module)
        .where("ref_entity", "=", input.ref.entity)
        .where("ref_id", "=", input.ref.id)
        .where("text", "=", input.text)
        .where("at", "=", input.at)
        .where("rrule", input.rrule === null ? "is" : "=", input.rrule)
        .where("done_at", "is", null)
        .executeTakeFirst();
      return found?.id ?? null;
    },
  };
}

export type RemindersStore = ReturnType<typeof createRemindersStore>;
