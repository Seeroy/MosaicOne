import { createHmac } from "node:crypto";
import type { ShareDeclaration } from "@mosaic/sdk";
import { Client, type Pool } from "pg";
import { liftForce, protectTables } from "./rls/policies.ts";
import { dropShareView, provisionShareView } from "./rls/share-view.ts";

const SLUG = /^[a-z][a-z0-9-]{1,30}$/;

/** `mod_<slug>` with dashes folded, used for both the schema and the role */
export function schemaName(slug: string): string {
  if (!SLUG.test(slug)) throw new Error(`Invalid module slug ${slug}`);
  return `mod_${slug.replaceAll("-", "_")}`;
}

// the name passed the slug check above, so it holds only [a-z0-9_]
const ident = (name: string): string => `"${name}"`;

/** The role password is derived, not stored: the same secret always yields the same password */
export function rolePassword(secret: string, slug: string): string {
  return createHmac("sha256", secret).update(`mod-role:${slug}`).digest("base64url");
}

/** Connection string of the module's own role, taken from the admin URL with credentials swapped */
export function moduleDatabaseUrl(adminUrl: string, secret: string, slug: string): string {
  const url = new URL(adminUrl);
  url.username = schemaName(slug);
  url.password = rolePassword(secret, slug);
  return url.toString();
}

/** Creates the role and the schema it owns; safe to run again */
export async function provisionSchema(admin: Pool, secret: string, slug: string): Promise<void> {
  const name = schemaName(slug);
  const password = rolePassword(secret, slug).replaceAll("'", "''");
  const client = await admin.connect();
  try {
    await client.query("BEGIN");
    const exists = await client.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [name]);
    if (exists.rowCount === 0) {
      await client.query(
        `CREATE ROLE ${ident(name)} LOGIN PASSWORD '${password}' NOSUPERUSER NOCREATEDB NOCREATEROLE`,
      );
    } else {
      await client.query(`ALTER ROLE ${ident(name)} PASSWORD '${password}'`);
    }
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${ident(name)} AUTHORIZATION ${ident(name)}`);
    await client.query(`ALTER ROLE ${ident(name)} SET search_path = ${ident(name)}`);
    // membership lets an admin that is not a superuser create the schema for the role
    await client.query(`GRANT ${ident(name)} TO CURRENT_USER`);
    await client.query("COMMIT");
  } catch (error: unknown) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export interface MigrationFile {
  name: string;
  sql: string;
  sha256: string;
}

/** logged in as the module role, since after `SET ROLE` the package SQL could just reset it */
export async function runMigrations(
  admin: Pool,
  secret: string,
  slug: string,
  migrations: readonly MigrationFile[],
  shares: readonly ShareDeclaration[] = [],
): Promise<string[]> {
  const adminUrl = admin.options.connectionString;
  if (adminUrl === undefined) throw new Error("The admin pool needs a connection string");
  const applied: string[] = [];
  const schema = schemaName(slug);
  const client = new Client({ connectionString: moduleDatabaseUrl(adminUrl, secret, slug) });
  await client.connect();
  try {
    await client.query(
      "CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz(3) NOT NULL DEFAULT now())",
    );
    const done = new Map(
      (
        await client.query<{ name: string; sha256: string }>("SELECT name, sha256 FROM _migrations")
      ).rows.map((row) => [row.name, row.sha256]),
    );
    for (const migration of migrations) {
      const known = done.get(migration.name);
      if (known !== undefined) {
        // an applied migration never changes (AGENTS.md rule 10)
        if (known !== migration.sha256)
          throw new Error(`Migration ${migration.name} was changed after it was applied`);
        continue;
      }
      await client.query("BEGIN");
      try {
        await liftForce(client, schema);
        await client.query(migration.sql);
        await client.query("INSERT INTO _migrations (name, sha256) VALUES ($1, $2)", [
          migration.name,
          migration.sha256,
        ]);
        await protectTables(client, schema);
        await client.query("COMMIT");
        applied.push(migration.name);
      } catch (error: unknown) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${migration.name} failed`, { cause: error });
      }
    }
    // shares are held against the tables only once every migration is in, even when nothing new was applied
    if (shares.length > 0) await provisionShareView(admin, slug, schema);
    await client.query("BEGIN");
    await protectTables(client, schema, shares);
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
  return applied;
}

/** Drops the schema and the role: only when the owner chose "delete data" on uninstall */
export async function dropSchema(admin: Pool, slug: string): Promise<void> {
  const name = schemaName(slug);
  await admin.query(`DROP SCHEMA IF EXISTS ${ident(name)} CASCADE`);
  await dropShareView(admin, name);
  await admin.query(`DROP ROLE IF EXISTS ${ident(name)}`);
}
