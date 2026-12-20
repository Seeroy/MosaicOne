import { type ForeignKey, foreignKeysOf, tablesOf } from "@mosaic/module-runtime";
import type { Pool } from "pg";

/** the rows of one person in one table of a module, however the table reaches them */
export interface TableScope {
  table: string;
  /** a condition on the table named `t`, with the person as `$1` */
  where: string;
}

const quoted = (name: string): string => `"${name.replaceAll('"', '""')}"`;

interface Known {
  owned: ReadonlySet<string>;
  /** the tables that hold somebody's rows: owned ones and those that follow them */
  reaching: ReadonlySet<string>;
  keys: readonly ForeignKey[];
  schema: string;
}

/** a table with no `user_id` belongs to whoever its parents belong to, the way its policy says */
function condition(known: Known, table: string, alias: string, trail: readonly string[]): string {
  if (known.owned.has(table)) return `${alias}.user_id = $1`;
  const parents = known.keys.filter(
    (key) => key.child === table && known.reaching.has(key.parent) && !trail.includes(key.parent),
  );
  const required = parents.filter((key) => key.required);
  const used = required.length > 0 ? required : parents;
  const visible = used.map((key, index) => {
    const parent = `${alias}p${index}`;
    const joined = key.columns
      .map(
        (column, at) =>
          `${parent}.${quoted(key.parent_columns[at] ?? column)} = ${alias}.${quoted(column)}`,
      )
      .join(" AND ");
    const above = condition(known, key.parent, parent, [...trail, table]);
    return `EXISTS (SELECT 1 FROM ${quoted(known.schema)}.${quoted(key.parent)} AS ${parent} WHERE ${joined} AND ${above})`;
  });
  if (visible.length === 0) return "($1::uuid IS NULL AND false)";
  return visible.join(required.length > 0 ? " AND " : " OR ");
}

/** Children before parents, so deleting in this order meets no foreign key; tables that reach no owner are left out */
export async function moduleScopes(pool: Pool, schema: string): Promise<TableScope[]> {
  const client = await pool.connect();
  try {
    const tables = await tablesOf(client, schema);
    const keys = (await foreignKeysOf(client, schema)).filter(
      (key) => key.child !== key.parent && !key.cloned,
    );
    const owned = new Set(tables.filter((table) => table.owned).map((table) => table.name));
    const reaching = new Set(owned);
    for (let grew = true; grew;) {
      grew = false;
      for (const key of keys) {
        if (reaching.has(key.child) || !reaching.has(key.parent)) continue;
        reaching.add(key.child);
        grew = true;
      }
    }
    const known: Known = { owned, reaching, keys, schema };
    const pending = new Set(reaching);
    const ordered: string[] = [];
    while (pending.size > 0) {
      // a table nobody pending still points at can go next; a cycle is let through as it is
      const free = [...pending].filter(
        (name) => !keys.some((key) => key.parent === name && pending.has(key.child)),
      );
      const next = free.length > 0 ? free : [...pending].slice(0, 1);
      for (const name of next) {
        pending.delete(name);
        ordered.push(name);
      }
    }
    return ordered.map((table) => ({ table, where: condition(known, table, "t", []) }));
  } finally {
    client.release();
  }
}

/** the `mod_*` schemas that exist, installed or kept after a removal with the data left */
export async function moduleSchemas(pool: Pool): Promise<string[]> {
  const result = await pool.query<{ schema_name: string }>(
    `SELECT schema_name FROM information_schema.schemata WHERE schema_name LIKE 'mod\\_%' ORDER BY 1`,
  );
  return result.rows.map((row) => row.schema_name);
}

export const scopedTable = (schema: string, table: string): string =>
  `${quoted(schema)}.${quoted(table)}`;
