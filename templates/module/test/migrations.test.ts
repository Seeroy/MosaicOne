import { afterAll, beforeAll, expect, test } from "bun:test";
import { type ModuleDatabase, startModuleDatabase } from "@mosaic/sdk/testing";

// a real Postgres 18 on the containers all tests share, Docker has to be running
let database: ModuleDatabase;

beforeAll(async () => {
  database = await startModuleDatabase({
    slug: "template",
    migrations: new URL("../migrations/", import.meta.url),
  });
}, 120_000);

afterAll(async () => {
  await database?.stop();
});

test("the migrations build the tables of the package", async () => {
  const sql = new Bun.SQL(database.url, { max: 1 });
  try {
    const rows = await sql`
      SELECT count(*)::int AS tables FROM information_schema.tables
      WHERE table_schema = ${database.schema}`;
    expect(rows[0]?.tables).toBeGreaterThan(0);
  } finally {
    await sql.close();
  }
});
