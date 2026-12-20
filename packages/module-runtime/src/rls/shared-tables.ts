import type { ShareDeclaration } from "@mosaic/sdk";
import type { ClientBase } from "pg";
import type { ForeignKey, TableRow } from "./tables.ts";

/** where a table of a shared kind hangs: the root itself, or by one column under another table of the kind */
export type SharedTable = { kind: string; table: string } & (
  | { role: "root"; key: string; record: boolean; ownerColumns: readonly string[] }
  | { role: "member"; parent: SharedTable; via: string; target: string }
);

const unfit = (schema: string, reason: string): Error =>
  new Error(`The shares of ${schema} do not fit its tables: ${reason}`);

function ownedTable(schema: string, tables: readonly TableRow[], name: string): void {
  const table = tables.find((candidate) => candidate.name === name);
  if (!table) throw unfit(schema, `there is no table ${name}`);
  if (!table.owned) throw unfit(schema, `${name} has no user_id column`);
}

/** one id has to name one row, or a grant of it could show more than was meant */
async function requireUniqueColumn(
  client: ClientBase,
  schema: string,
  table: string,
  column: string,
): Promise<void> {
  const found = await client.query(
    `SELECT 1 FROM pg_index i
     JOIN pg_class c ON c.oid = i.indrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = i.indkey[0]
     WHERE n.nspname = $1 AND c.relname = $2 AND a.attname = $3
       AND i.indisunique AND i.indnkeyatts = 1 AND i.indpred IS NULL`,
    [schema, table, column],
  );
  if (found.rowCount === 0) throw unfit(schema, `${table}.${column} is not unique by itself`);
}

/** a column named here that does not exist would guard nothing without a word */
async function requireColumns(
  client: ClientBase,
  schema: string,
  table: string,
  columns: readonly string[],
): Promise<void> {
  if (columns.length === 0) return;
  const found = await client.query<{ name: string }>(
    `SELECT a.attname::text AS name FROM pg_attribute a
     JOIN pg_class c ON c.oid = a.attrelid
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND c.relname = $2 AND a.attnum > 0 AND NOT a.attisdropped`,
    [schema, table],
  );
  const known = new Set(found.rows.map((row) => row.name));
  const missing = columns.find((column) => !known.has(column));
  if (missing !== undefined) throw unfit(schema, `${table} has no column ${missing}`);
}

/** the declaration held against the schema after migrations; a package that fails is not activated */
export async function sharedTablesOf(
  client: ClientBase,
  schema: string,
  declarations: readonly ShareDeclaration[],
  tables: readonly TableRow[],
  keys: readonly ForeignKey[],
): Promise<Map<string, SharedTable>> {
  const shared = new Map<string, SharedTable>();
  for (const { kind, root, members, record, ownerColumns } of declarations) {
    ownedTable(schema, tables, root.table);
    await requireUniqueColumn(client, schema, root.table, root.key);
    await requireColumns(client, schema, root.table, ownerColumns);
    shared.set(root.table, {
      kind,
      table: root.table,
      role: "root",
      key: root.key,
      record,
      ownerColumns,
    });
    for (const { table, parent, via } of members) {
      ownedTable(schema, tables, table);
      const above = shared.get(parent);
      if (!above) throw unfit(schema, `${table} hangs under ${parent}, which is not named before`);
      const key = keys.find(
        (candidate) =>
          candidate.child === table &&
          candidate.parent === parent &&
          candidate.columns.length === 1 &&
          candidate.columns[0] === via,
      );
      const target = key?.parent_columns[0];
      if (target === undefined) {
        throw unfit(schema, `${table}.${via} is not a foreign key of one column to ${parent}`);
      }
      if (above.role === "root" && target !== above.key) {
        throw unfit(schema, `${table}.${via} does not point at ${parent}.${above.key}`);
      }
      shared.set(table, { kind, table, role: "member", parent: above, via, target });
    }
  }
  return shared;
}
