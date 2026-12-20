import type { Pool, PoolClient } from "pg";
import { type Counts, deleteEverything, deleteModuleRows } from "../data/delete-rows.ts";

/** how the other side of a shared thing names an account that is gone */
const DELETED_ACCOUNT = { ru: "Удалённый аккаунт", en: "Deleted account" } as const;

const FOREIGN_KEY_VIOLATION = "23503";

export interface Departing {
  id: string;
  /** every spelling of the name that the logs and notices of others may hold */
  names: readonly string[];
}

/** the name for a reader, by the language of the row `alias` stands for */
const label = (alias: string): string =>
  `CASE WHEN ${alias}.language = 'en' THEN $2::text ELSE $3::text END`;

/** the other side keeps what it wrote or was told, with the person's name replaced and the id dropped */
async function renameInRecordsOfOthers(client: PoolClient, who: Departing): Promise<void> {
  const parameters = [who.id, DELETED_ACCOUNT.en, DELETED_ACCOUNT.ru];
  // who they shared with or who wrote into their data, found before the ids are dropped
  const others = await client.query<{ user_id: string }>(
    `SELECT DISTINCT user_id FROM audit_log WHERE user_id <> $1::uuid
       AND (details->>'withId' = $1::text OR details->>'byId' = $1::text OR details->>'ownerId' = $1::text)`,
    [who.id],
  );
  const notified = others.rows.map((row) => row.user_id);
  for (const name of who.names) {
    await client.query(
      `UPDATE audit_log a SET resource_name = replace(a.resource_name, $4::text, ${label("u")})
       FROM "user" u WHERE u.id = a.user_id AND a.user_id <> $1::uuid AND a.category = 'sharing'
         AND a.resource_name LIKE '%' || $4::text || '%' AND a.details->>'withId' = $1::text`,
      [...parameters, name],
    );
    await client.query(
      `UPDATE notification n SET title = replace(n.title, $4::text, ${label("u")}),
         body = replace(n.body, $4::text, ${label("u")})
       FROM "user" u WHERE u.id = n.user_id AND n.user_id <> $1::uuid AND n.user_id = ANY($5::uuid[]) AND n.source = 'core'
         AND (n.title LIKE '%' || $4::text || '%' OR n.body LIKE '%' || $4::text || '%')`,
      [...parameters, name, notified],
    );
  }
  await client.query(
    `UPDATE audit_log a SET details = (a.details - 'byId' - 'withId' - 'ownerId')
         || CASE WHEN a.details->>'byId' = $1::text THEN jsonb_build_object('by', ${label("u")}) ELSE '{}'::jsonb END
         || CASE WHEN a.details->>'withId' = $1::text THEN jsonb_build_object('with', ${label("u")}) ELSE '{}'::jsonb END
         || CASE WHEN a.details->>'ownerId' = $1::text THEN jsonb_build_object('owner', ${label("u")}) ELSE '{}'::jsonb END
     FROM "user" u WHERE u.id = a.user_id AND a.user_id <> $1::uuid
       AND (a.details->>'byId' = $1::text OR a.details->>'withId' = $1::text OR a.details->>'ownerId' = $1::text)`,
    parameters,
  );
  // the line of an administrator about this account kept its name
  await client.query(
    `UPDATE audit_log a SET resource_name = ${label("u")} FROM "user" u
     WHERE u.id = a.user_id AND a.user_id <> $1::uuid AND a.resource_type = 'account' AND a.resource_id = $1::text`,
    parameters,
  );
  const trail = await client.query("SELECT to_regclass('admin_audit_log') AS found");
  if (trail.rows[0]?.found !== null)
    await client.query(
      `UPDATE admin_audit_log SET target_name = $2::text,
         resource_name = CASE WHEN resource_type = 'account' THEN $2::text ELSE resource_name END
       WHERE target_user_id = $1::uuid OR (resource_type = 'account' AND resource_id = $1::text)`,
      [who.id, DELETED_ACCOUNT.en],
    );
}

interface Reference {
  table: string;
  column: string;
}

/** every place that points at the account, and every table that keeps a `user_id` without a key, so none is forgotten */
async function referencesToUser(client: PoolClient): Promise<Reference[]> {
  const keyed = await client.query<{ table_name: string; column_name: string }>(
    `SELECT c.conrelid::regclass::text AS table_name, a.attname AS column_name
     FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
     WHERE c.contype = 'f' AND c.confrelid = 'public."user"'::regclass AND cardinality(c.conkey) = 1
       AND c.conrelid <> c.confrelid
     ORDER BY 1, 2`,
  );
  const named = await client.query<{ table_name: string; column_name: string }>(
    `SELECT c.oid::regclass::text AS table_name, a.attname AS column_name
     FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attname = 'user_id' AND NOT a.attisdropped
     WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') ORDER BY 1`,
  );
  const seen = new Set<string>();
  return [...keyed.rows, ...named.rows]
    .map((row) => ({ table: row.table_name, column: row.column_name }))
    .filter(({ table, column }) => {
      const key = `${table}.${column}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/** a table another still points at waits for its turn; what nothing frees is an error */
async function eraseReferences(client: PoolClient, userId: string, counts: Counts): Promise<void> {
  let pending = await referencesToUser(client);
  while (pending.length > 0) {
    const stuck: Reference[] = [];
    for (const { table, column } of pending) {
      await client.query("SAVEPOINT reference");
      try {
        const result = await client.query(`DELETE FROM ${table} WHERE "${column}" = $1`, [userId]);
        counts[table] = (counts[table] ?? 0) + (result.rowCount ?? 0);
        await client.query("RELEASE SAVEPOINT reference");
      } catch (error: unknown) {
        await client.query("ROLLBACK TO SAVEPOINT reference");
        const code =
          typeof error === "object" && error !== null && "code" in error ? error.code : "";
        if (code !== FOREIGN_KEY_VIOLATION) throw error;
        stuck.push({ table, column });
      }
    }
    if (stuck.length === pending.length)
      throw new Error(`rows of the account are still pointed at from ${stuck[0]?.table}`);
    pending = stuck;
  }
}

/** everything of the account in the core and in the module schemas, in one transaction of the caller */
export async function eraseAccountRows(
  client: PoolClient,
  who: Departing,
  schemas: readonly string[],
  pool: Pool,
  counts: Counts,
): Promise<void> {
  await renameInRecordsOfOthers(client, who);
  // people who joined by an invitation this account made keep their accounts and lose only the pointer
  await client.query(
    `UPDATE "user" SET invite_id = NULL WHERE invite_id IN (SELECT id FROM invite WHERE user_id = $1)`,
    [who.id],
  );
  await deleteModuleRows(client, pool, who.id, schemas, counts);
  await deleteEverything(client, who.id, counts);
  await eraseReferences(client, who.id, counts);
  counts["user"] = (await client.query(`DELETE FROM "user" WHERE id = $1`, [who.id])).rowCount ?? 0;
}
