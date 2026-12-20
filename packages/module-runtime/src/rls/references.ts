import { createHash } from "node:crypto";
import type { ClientBase } from "pg";
import { quoted } from "./sql.ts";
import type { ForeignKey, TableRow } from "./tables.ts";

// Postgres checks a foreign key past row level security, so a row of one's own could name a row of somebody else

const PREFIX = "mosaic_ref_";

interface Guard {
  name: string;
  table: string;
  deferred: boolean;
  body: string;
}

function guardOf(schema: string, key: ForeignKey, tables: readonly TableRow[]): Guard {
  const has = (name: string): boolean => tables.some((table) => table.name === name && table.owned);
  const owners = has(key.child) && has(key.parent);
  const watched = [...key.columns, ...(has(key.child) ? ["user_id"] : [])];
  const row = (record: string): string =>
    `ROW(${watched.map((column) => `${record}.${quoted(column)}`).join(", ")})`;
  const present = key.columns.map((column) => `NEW.${quoted(column)} IS NOT NULL`).join(" AND ");
  const matches = key.columns.map(
    (column, index) =>
      `parent.${quoted(key.parent_columns[index] ?? column)} = NEW.${quoted(column)}`,
  );
  // a parent with no user of its own is visible only to whom it belongs, which its policy sees to
  if (owners) matches.push(`parent."user_id" = NEW."user_id"`);
  // the same error as for an id that is nowhere, so the answer does not say whether the row exists
  const body = `
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF ${row("NEW")} IS NOT DISTINCT FROM ${row("OLD")} THEN RETURN NULL; END IF;
  END IF;
  IF ${present} AND NOT EXISTS (
    SELECT 1 FROM ${quoted(schema)}.${quoted(key.parent)} AS parent WHERE ${matches.join(" AND ")}
  ) THEN
    RAISE EXCEPTION 'a row of % refers to a row that is not there', TG_TABLE_NAME
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  RETURN NULL;
END`;
  const digest = createHash("sha256").update(`${key.child}:${key.deferred}:${body}`).digest("hex");
  return {
    name: `${PREFIX}${digest.slice(0, 16)}`,
    table: key.child,
    deferred: key.deferred,
    body,
  };
}

interface Standing {
  name: string;
  table: string | null;
}

/** the guard functions of the schema, each with the table whose trigger runs it */
async function standing(client: ClientBase, schema: string): Promise<Standing[]> {
  const result = await client.query<Standing>(
    `SELECT p.proname AS name, c.relname AS table
     FROM pg_proc p
     JOIN pg_namespace n ON n.oid = p.pronamespace
     LEFT JOIN pg_trigger t ON t.tgfoid = p.oid AND t.tgparentid = 0
     LEFT JOIN pg_class c ON c.oid = t.tgrelid
     WHERE n.nspname = $1 AND starts_with(p.proname, $2)`,
    [schema, PREFIX],
  );
  return result.rows;
}

async function drop(client: ClientBase, schema: string, guard: Standing): Promise<void> {
  if (guard.table !== null) {
    await client.query(
      `DROP TRIGGER IF EXISTS ${quoted(guard.name)} ON ${quoted(schema)}.${quoted(guard.table)}`,
    );
  }
  await client.query(`DROP FUNCTION IF EXISTS ${quoted(schema)}.${quoted(guard.name)}()`);
}

export async function dropReferenceGuards(client: ClientBase, schema: string): Promise<void> {
  for (const guard of await standing(client, schema)) await drop(client, schema, guard);
}

/** one trigger per key between tables with rows of somebody: the row named must be of the same account */
export async function guardReferences(
  client: ClientBase,
  schema: string,
  tables: readonly TableRow[],
  keys: readonly ForeignKey[],
  held: ReadonlySet<string>,
): Promise<void> {
  const wanted = new Map(
    keys
      .filter((key) => !key.cloned && held.has(key.child) && held.has(key.parent))
      .map((key) => guardOf(schema, key, tables))
      .map((guard) => [guard.name, guard]),
  );
  for (const guard of await standing(client, schema)) {
    if (wanted.get(guard.name)?.table === guard.table) wanted.delete(guard.name);
    else await drop(client, schema, guard);
  }
  for (const guard of wanted.values()) {
    const target = `${quoted(schema)}.${quoted(guard.table)}`;
    const fn = `${quoted(schema)}.${quoted(guard.name)}`;
    await client.query(
      `CREATE FUNCTION ${fn}() RETURNS trigger LANGUAGE plpgsql AS $mosaic$${guard.body}$mosaic$`,
    );
    // after the statement, so rows that name each other may arrive together as the key itself allows
    await client.query(
      `CREATE CONSTRAINT TRIGGER ${quoted(guard.name)} AFTER INSERT OR UPDATE ON ${target}
       ${guard.deferred ? "DEFERRABLE INITIALLY DEFERRED" : "NOT DEFERRABLE"}
       FOR EACH ROW EXECUTE FUNCTION ${fn}()`,
    );
  }
}
