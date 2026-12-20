import type { ClientBase } from "pg";
import { quoted } from "./sql.ts";

// without this an editor could pass `USING` as a writer and `WITH CHECK` as the owner, and take the row away

const NAME = "mosaic_keep_owner";

async function guarded(client: ClientBase, schema: string): Promise<string[]> {
  const result = await client.query<{ table: string }>(
    `SELECT c.relname AS table FROM pg_trigger t
     JOIN pg_class c ON c.oid = t.tgrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND t.tgname = $2 AND t.tgparentid = 0`,
    [schema, NAME],
  );
  return result.rows.map((row) => row.table);
}

/** `user_id` of a row of a shareable table never changes, by anybody */
export async function guardOwners(
  client: ClientBase,
  schema: string,
  wanted: ReadonlySet<string>,
): Promise<void> {
  const standing = new Set(await guarded(client, schema));
  const fn = `${quoted(schema)}.${quoted(NAME)}`;
  for (const table of standing) {
    if (wanted.has(table)) continue;
    await client.query(`DROP TRIGGER ${quoted(NAME)} ON ${quoted(schema)}.${quoted(table)}`);
  }
  const missing = [...wanted].filter((table) => !standing.has(table));
  if (missing.length === 0) return;
  await client.query(`CREATE OR REPLACE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $mosaic$
BEGIN
  RAISE EXCEPTION 'the user_id of a row of % never changes', TG_TABLE_NAME USING ERRCODE = 'check_violation';
END$mosaic$`);
  for (const table of missing) {
    await client.query(
      `CREATE TRIGGER ${quoted(NAME)} BEFORE UPDATE ON ${quoted(schema)}.${quoted(table)}
       FOR EACH ROW WHEN (OLD.user_id IS DISTINCT FROM NEW.user_id) EXECUTE FUNCTION ${fn}()`,
    );
  }
}

const COLUMNS_NAME = "mosaic_keep_columns";

async function guardedColumns(client: ClientBase, schema: string): Promise<string[]> {
  const result = await client.query<{ table: string }>(
    `SELECT c.relname AS table FROM pg_trigger t
     JOIN pg_class c ON c.oid = t.tgrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND t.tgname = $2 AND t.tgparentid = 0`,
    [schema, COLUMNS_NAME],
  );
  return result.rows.map((row) => row.table);
}

/** under an opened grant a writer of a record leaves these columns as the owner has them */
export async function guardOwnerColumns(
  client: ClientBase,
  schema: string,
  wanted: ReadonlyMap<string, readonly string[]>,
): Promise<void> {
  const fn = `${quoted(schema)}.${quoted(COLUMNS_NAME)}`;
  for (const table of await guardedColumns(client, schema)) {
    await client.query(
      `DROP TRIGGER ${quoted(COLUMNS_NAME)} ON ${quoted(schema)}.${quoted(table)}`,
    );
  }
  const guarding = [...wanted].filter(([, columns]) => columns.length > 0);
  if (guarding.length === 0) return;
  await client.query(`CREATE OR REPLACE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $mosaic$
DECLARE
  name text;
BEGIN
  FOREACH name IN ARRAY TG_ARGV LOOP
    IF to_jsonb(OLD) -> name IS DISTINCT FROM to_jsonb(NEW) -> name THEN
      RAISE EXCEPTION 'the column % of % stays with the owner', name, TG_TABLE_NAME
        USING ERRCODE = 'check_violation';
    END IF;
  END LOOP;
  RETURN NEW;
END$mosaic$`);
  for (const [table, columns] of guarding) {
    const literals = columns.map((column) => `'${column.replaceAll("'", "''")}'`).join(", ");
    // only a call with a grant opened can be a writer; a migration or the owner passes
    await client.query(
      `CREATE TRIGGER ${quoted(COLUMNS_NAME)} BEFORE UPDATE ON ${quoted(schema)}.${quoted(table)}
       FOR EACH ROW WHEN (NULLIF(current_setting('mosaic.share', true), '') IS NOT NULL
         AND OLD.user_id IS DISTINCT FROM NULLIF(current_setting('mosaic.user_id', true), '')::uuid)
       EXECUTE FUNCTION ${fn}(${literals})`,
    );
  }
}
