import { type Database, runAsSystem } from "@mosaic/core";
import { Client } from "pg";
import { moduleDatabaseUrl, schemaName } from "./module-db.ts";
import { USER_SETTING } from "./rls/policies.ts";

// how much the tables of modules keep of each account, for its storage quota (ADR-0078)

export interface MeasureDeps {
  prisma: Database;
  /** admin connection string, module role credentials are derived from it */
  databaseUrl: string;
  secret: string;
}

const quoted = (name: string): string => `"${name.replaceAll('"', '""')}"`;

/** the bytes of the rows each account sees in one schema; indexes and tables of everybody are not counted */
async function measureSchema(
  deps: MeasureDeps,
  slug: string,
  userIds: readonly string[],
): Promise<Map<string, number>> {
  const schema = schemaName(slug);
  const client = new Client({
    connectionString: moduleDatabaseUrl(deps.databaseUrl, deps.secret, slug),
  });
  await client.connect();
  try {
    const owned = await client.query<{ name: string }>(
      `SELECT c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = $1 AND c.relkind IN ('r', 'p') AND c.relrowsecurity AND NOT c.relispartition`,
      [schema],
    );
    const sizes = new Map<string, number>();
    if (owned.rows.length === 0) return sizes;
    const sum = owned.rows
      .map(
        ({ name }) =>
          `(SELECT coalesce(sum(pg_column_size(t.*)), 0) FROM ${quoted(schema)}.${quoted(name)} t)`,
      )
      .join(" + ");
    for (const userId of userIds) {
      // row level security shows the role the rows of this account alone
      await client.query("BEGIN READ ONLY");
      await client.query("SELECT set_config($1, $2, true)", [USER_SETTING, userId]);
      const result = await client.query<{ bytes: string }>(`SELECT (${sum})::bigint AS bytes`);
      await client.query("COMMIT");
      sizes.set(userId, Number(result.rows[0]?.bytes ?? 0));
    }
    return sizes;
  } finally {
    await client.end();
  }
}

/** Measures every account over every installed package; a package that cannot be read is skipped */
export async function measureModuleData(
  deps: MeasureDeps,
  failed?: (slug: string, error: unknown) => void,
): Promise<void> {
  const { prisma } = deps;
  const users = await runAsSystem(() => prisma.user.findMany({ select: { id: true } }));
  const packages = await runAsSystem(() =>
    prisma.modulePackage.findMany({ select: { slug: true } }),
  );
  const userIds = users.map((user) => user.id);
  const totals = new Map(userIds.map((id) => [id, 0]));
  for (const { slug } of packages) {
    try {
      for (const [userId, bytes] of await measureSchema(deps, slug, userIds))
        totals.set(userId, (totals.get(userId) ?? 0) + bytes);
    } catch (error: unknown) {
      failed?.(slug, error);
    }
  }
  for (const [userId, bytes] of totals) {
    const measured = { moduleBytes: BigInt(bytes), measuredAt: new Date() };
    await runAsSystem(() =>
      prisma.accountStorage.upsert({
        where: { userId },
        create: { userId, ...measured },
        update: measured,
      }),
    );
  }
}
