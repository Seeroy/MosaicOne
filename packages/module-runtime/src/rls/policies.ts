import { createHash } from "node:crypto";
import type { ShareDeclaration } from "@mosaic/sdk";
import { Client, type ClientBase } from "pg";
import { guardOwnerColumns, guardOwners } from "./owner-guard.ts";
import { dropReferenceGuards, guardReferences } from "./references.ts";
import { settingId, USER_SETTING } from "./settings.ts";
import { type Policy, sharedPolicies } from "./shared-policies.ts";
import { type SharedTable, sharedTablesOf } from "./shared-tables.ts";
import { quoted } from "./sql.ts";
import { type ForeignKey, foreignKeysOf, type TableRow, tablesOf } from "./tables.ts";

// row level security over the tables of a module: a query that forgets the user sees nobody else's rows (ADR-0074)

export { USER_SETTING } from "./settings.ts";

const PREFIX = "mosaic_owner_";

/** a row with no `user_id` belongs to whoever its parent belongs to */
function throughParents(
  schema: string,
  table: string,
  keys: readonly ForeignKey[],
  shared: ReadonlyMap<string, SharedTable>,
): string {
  const required = keys.filter((key) => key.required);
  const used = required.length > 0 ? required : keys;
  const visible = used.map((key) => {
    const joined = key.columns
      .map((column, index) => {
        const target = key.parent_columns[index] ?? column;
        return `parent.${quoted(target)} = ${quoted(table)}.${quoted(column)}`;
      })
      .join(" AND ");
    // a table that is not listed follows a shared one only into the user's own rows, never through a grant
    const own = shared.has(key.parent) ? ` AND parent.user_id = ${settingId(USER_SETTING)}` : "";
    return `EXISTS (SELECT 1 FROM ${quoted(schema)}.${quoted(key.parent)} AS parent WHERE ${joined}${own})`;
  });
  return visible.join(required.length > 0 ? " AND " : " OR ");
}

/** the policies per table that holds somebody's rows; the other tables are the module's own reference data */
function policiesOf(
  schema: string,
  tables: readonly TableRow[],
  keys: readonly ForeignKey[],
  shared: ReadonlyMap<string, SharedTable>,
): Map<string, Policy[] | string> {
  const mine = `user_id = ${settingId(USER_SETTING)}`;
  const owned = new Set(tables.filter((table) => table.owned).map((table) => table.name));
  for (let grew = true; grew;) {
    grew = false;
    for (const key of keys) {
      if (owned.has(key.child) || !owned.has(key.parent)) continue;
      owned.add(key.child);
      grew = true;
    }
  }
  return new Map(
    tables
      .filter((table) => owned.has(table.name))
      .map((table): [string, Policy[] | string] => {
        const kept = shared.get(table.name);
        if (kept) return [table.name, sharedPolicies(schema, kept)];
        if (table.owned) return [table.name, mine];
        const parents = keys.filter((key) => key.child === table.name && owned.has(key.parent));
        return [table.name, throughParents(schema, table.name, parents, shared)];
      }),
  );
}

interface Named {
  name: string;
  clause: string;
}

/** named by what they say, so a changed condition replaces the old one and an unchanged one stays */
function namedPolicies(wanted: Policy[] | string): Named[] {
  const digest = createHash("sha256")
    .update(typeof wanted === "string" ? wanted : JSON.stringify(wanted))
    .digest("hex")
    .slice(0, 12);
  if (typeof wanted === "string")
    return [{ name: `${PREFIX}${digest}`, clause: `USING (${wanted})` }];
  return wanted.map(({ command, using, check }) => ({
    name: `${PREFIX}${digest}_${command.toLowerCase()}`,
    clause: [
      `FOR ${command}`,
      ...(using === undefined ? [] : [`USING (${using})`]),
      ...(check === undefined ? [] : [`WITH CHECK (${check})`]),
    ].join(" "),
  }));
}

/** Runs as the owner of the tables in the caller's transaction; with `shares` the view of grants must exist already */
export async function protectTables(
  client: ClientBase,
  schema: string,
  shares: readonly ShareDeclaration[] = [],
): Promise<void> {
  const tables = await tablesOf(client, schema);
  const keys = await foreignKeysOf(client, schema);
  const shared = await sharedTablesOf(client, schema, shares, tables, keys);
  const wanted = policiesOf(
    schema,
    tables,
    keys.filter((key) => key.child !== key.parent),
    shared,
  );
  for (const table of tables) {
    const found = wanted.get(table.name);
    if (found === undefined) continue;
    const policies = namedPolicies(found);
    const standing = table.policies.filter((name) => name.startsWith(PREFIX));
    const asWanted =
      standing.length === policies.length &&
      policies.every((policy) => standing.includes(policy.name));
    if (table.enabled && table.forced && asWanted) continue;
    const target = `${quoted(schema)}.${quoted(table.name)}`;
    for (const old of standing) await client.query(`DROP POLICY ${quoted(old)} ON ${target}`);
    for (const { name, clause } of policies) {
      await client.query(`CREATE POLICY ${quoted(name)} ON ${target} ${clause}`);
    }
    await client.query(`ALTER TABLE ${target} ENABLE ROW LEVEL SECURITY`);
    // the module's role owns its tables, and an owner passes its own policies unless forced
    await client.query(`ALTER TABLE ${target} FORCE ROW LEVEL SECURITY`);
  }
  await guardOwners(client, schema, new Set(shared.keys()));
  await guardOwnerColumns(
    client,
    schema,
    new Map(
      [...shared.values()].flatMap((kept) =>
        kept.role === "root" ? [[kept.table, kept.ownerColumns] as const] : [],
      ),
    ),
  );
  await guardReferences(client, schema, tables, keys, new Set(wanted.keys()));
}

/** a migration rewrites everybody's rows, so inside its transaction the owner passes the policies again */
export async function liftForce(client: ClientBase, schema: string): Promise<void> {
  // the bodies of the guards name columns the migration may rename, so they are made anew after it
  await dropReferenceGuards(client, schema);
  for (const table of await tablesOf(client, schema)) {
    if (!table.forced) continue;
    await client.query(
      `ALTER TABLE ${quoted(schema)}.${quoted(table.name)} NO FORCE ROW LEVEL SECURITY`,
    );
  }
}

/** protects an installed package on its own connection; api and worker may both be at it */
export async function protectSchema(
  databaseUrl: string,
  schema: string,
  shares: readonly ShareDeclaration[] = [],
): Promise<void> {
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`rls:${schema}`]);
    await protectTables(client, schema, shares);
    await client.query("COMMIT");
  } finally {
    // a transaction that failed ends with its connection
    await client.end();
  }
}
