import type { ClientBase } from "pg";

export interface TableRow {
  name: string;
  owned: boolean;
  enabled: boolean;
  forced: boolean;
  policies: string[];
}

export interface ForeignKey {
  child: string;
  parent: string;
  columns: string[];
  parent_columns: string[];
  required: boolean;
  deferred: boolean;
  /** a copy Postgres made for a partition of a key declared on the table above it */
  cloned: boolean;
}

export async function tablesOf(client: ClientBase, schema: string): Promise<TableRow[]> {
  const result = await client.query<TableRow>(
    `SELECT c.relname AS name,
       EXISTS (SELECT 1 FROM pg_attribute a
         WHERE a.attrelid = c.oid AND a.attname = 'user_id' AND NOT a.attisdropped) AS owned,
       c.relrowsecurity AS enabled,
       c.relforcerowsecurity AS forced,
       ARRAY(SELECT p.polname::text FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
     FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = $1 AND c.relkind IN ('r', 'p')
     ORDER BY c.relname`,
    [schema],
  );
  return result.rows;
}

/** the keys between tables of the schema, those of a table on itself included */
export async function foreignKeysOf(client: ClientBase, schema: string): Promise<ForeignKey[]> {
  const result = await client.query<ForeignKey>(
    `SELECT child.relname AS child, parent.relname AS parent,
       ARRAY(SELECT a.attname::text FROM unnest(k.conkey) WITH ORDINALITY AS u(n, i)
         JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = u.n ORDER BY u.i) AS columns,
       ARRAY(SELECT a.attname::text FROM unnest(k.confkey) WITH ORDINALITY AS u(n, i)
         JOIN pg_attribute a ON a.attrelid = k.confrelid AND a.attnum = u.n ORDER BY u.i)
         AS parent_columns,
       (SELECT bool_and(a.attnotnull) FROM pg_attribute a
         WHERE a.attrelid = k.conrelid AND a.attnum = ANY(k.conkey)) AS required,
       k.condeferred AS deferred,
       k.conparentid <> 0 AS cloned
     FROM pg_constraint k
     JOIN pg_class child ON child.oid = k.conrelid
     JOIN pg_class parent ON parent.oid = k.confrelid
     JOIN pg_namespace n ON n.oid = child.relnamespace
     WHERE k.contype = 'f' AND n.nspname = $1 AND parent.relnamespace = child.relnamespace
     ORDER BY child.relname, k.conname`,
    [schema],
  );
  return result.rows;
}
