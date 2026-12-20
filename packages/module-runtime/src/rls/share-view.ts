import type { Pool, PoolClient } from "pg";
import { USER_SETTING, settingId } from "./settings.ts";
import { quoted } from "./sql.ts";

// the grants reach a module through one view of its own, outside its schema so that its role cannot drop it

const SHARE_SCHEMA = "mosaic_share";

export const shareView = (schema: string): string => `${SHARE_SCHEMA}.${quoted(schema)}`;

async function locked(admin: Pool, work: (client: PoolClient) => Promise<void>): Promise<void> {
  const client = await admin.connect();
  try {
    await client.query("BEGIN");
    // api and worker both come here at start
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", ["mosaic:share-views"]);
    await work(client);
    await client.query("COMMIT");
  } catch (error: unknown) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

/** as the core's own database user; the module's role may read the view and nothing else */
export async function provisionShareView(admin: Pool, slug: string, schema: string): Promise<void> {
  const view = shareView(schema);
  const role = quoted(schema);
  await locked(admin, async (client) => {
    await client.query(`CREATE SCHEMA IF NOT EXISTS ${SHARE_SCHEMA}`);
    // the slug and the schema passed the slug check of `schemaName`, so both are safe inside a literal
    await client.query(`
      CREATE OR REPLACE VIEW ${view} WITH (security_barrier = true) AS
      SELECT g.id, g.owner_id, g.kind, g.resource_id, g.level::text AS level
      FROM share_grant g
      JOIN "user" o ON o.id = g.owner_id AND o.blocked_at IS NULL
      JOIN "user" r ON r.id = g.recipient_id AND r.blocked_at IS NULL
      WHERE g.space = '${slug}' AND g.state = 'active' AND g.recipient_id = ${settingId(USER_SETTING)}`);
    await client.query(`REVOKE ALL ON ${view} FROM PUBLIC`);
    await client.query(`GRANT USAGE ON SCHEMA ${SHARE_SCHEMA} TO ${role}`);
    await client.query(`GRANT SELECT ON ${view} TO ${role}`);
  });
}

/** after the schema of the module, whose policies read the view, and before its role */
export async function dropShareView(admin: Pool, schema: string): Promise<void> {
  const role = quoted(schema);
  await locked(admin, async (client) => {
    const found = await client.query<{ shares: boolean; role: boolean }>(
      `SELECT to_regnamespace($1) IS NOT NULL AS shares, to_regrole($2) IS NOT NULL AS role`,
      [SHARE_SCHEMA, schema],
    );
    if (!found.rows[0]?.shares) return;
    await client.query(`DROP VIEW IF EXISTS ${shareView(schema)}`);
    if (found.rows[0].role)
      await client.query(`REVOKE USAGE ON SCHEMA ${SHARE_SCHEMA} FROM ${role}`);
  });
}
