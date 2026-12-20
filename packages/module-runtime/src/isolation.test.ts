import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { leaseTestStack, type TestStack } from "@mosaic/sdk/testing";
import { Kysely, PostgresDialect, sql } from "kysely";
import { Pool } from "pg";
import { issueTicket, readTicket } from "./host/call-ticket.ts";
import {
  type MigrationFile,
  moduleDatabaseUrl,
  provisionSchema,
  runMigrations,
} from "./module-db.ts";
import { userScopedPool } from "./rls/scoped-pool.ts";
import { bindUser } from "./user-binding.ts";

const A = "018f0000-0000-7000-8000-00000000000a";
const B = "018f0000-0000-7000-8000-00000000000b";
const SECRET = Buffer.alloc(32, 3).toString("base64");
const BUILTIN = new URL("../../../modules/", import.meta.url).pathname;

const migration = (name: string, text: string): MigrationFile => ({
  name,
  sql: text,
  sha256: new Bun.CryptoHasher("sha256").update(text).digest("hex"),
});

const FIRST = migration(
  "0001_init.sql",
  `CREATE TABLE list (id int PRIMARY KEY, user_id uuid NOT NULL, title text NOT NULL);
   CREATE TABLE line (list_id int NOT NULL REFERENCES list ON DELETE CASCADE, text text NOT NULL);
   CREATE TABLE mark (line_text text, list_id int REFERENCES list ON DELETE CASCADE);
   CREATE TABLE unit (code text PRIMARY KEY);
   INSERT INTO unit VALUES ('kg');`,
);

interface Tables {
  list: { id: number; user_id: string; title: string };
  line: { list_id: number; text: string };
  unit: { code: string };
}

let stack: TestStack;
let admin: Pool;
let db: Kysely<Tables>;

const open = (url: string): Kysely<Tables> =>
  new Kysely<Tables>({
    // one connection, so that a user left on it would be seen by the next call
    dialect: new PostgresDialect({
      pool: userScopedPool(new Pool({ connectionString: url, max: 1 })),
    }),
  });

const as = <T>(userId: string, work: () => Promise<T>): Promise<T> =>
  bindUser(userId, async () => await work());

const titles = async (): Promise<string[]> =>
  (await db.selectFrom("list").select("title").orderBy("id").execute()).map((row) => row.title);

beforeAll(async () => {
  stack = await leaseTestStack();
  const url = await stack.createDatabase();
  admin = new Pool({ connectionString: url, max: 2 });
  await provisionSchema(admin, SECRET, "probe");
  await runMigrations(admin, SECRET, "probe", [FIRST]);
  db = open(moduleDatabaseUrl(url, SECRET, "probe"));
  for (const [userId, id, title] of [
    [A, 1, "of A"],
    [B, 2, "of B"],
  ] as const) {
    await as(userId, async () => {
      await db.insertInto("list").values({ id, user_id: userId, title }).execute();
      await db.insertInto("line").values({ list_id: id, text: title }).execute();
    });
  }
}, 120_000);

afterAll(async () => {
  await db?.destroy();
  await admin?.end();
  await stack?.release();
});

describe("a query of a module that forgets the user", () => {
  test("reads only the rows of the user of the call, the child tables included", async () => {
    expect(await as(A, titles)).toEqual(["of A"]);
    expect(await as(B, titles)).toEqual(["of B"]);
    const lines = await as(B, () => db.selectFrom("line").select("text").execute());
    expect(lines).toEqual([{ text: "of B" }]);
    const joined = await as(B, () =>
      sql<{ text: string }>`SELECT text FROM line WHERE list_id = 1`.execute(db),
    );
    expect(joined.rows).toEqual([]);
  });

  test("changes nothing of another user and cannot write in their name", async () => {
    const changed = await as(B, () => db.updateTable("list").set({ title: "taken" }).execute());
    expect(changed[0]?.numUpdatedRows).toBe(1n);
    await as(B, () => db.deleteFrom("line").where("list_id", "=", 1).execute());
    await expect(
      as(B, () => db.insertInto("list").values({ id: 3, user_id: A, title: "x" }).execute()),
    ).rejects.toThrow("row-level security");
    await expect(
      as(B, () => db.insertInto("line").values({ list_id: 1, text: "x" }).execute()),
    ).rejects.toThrow("row-level security");
    expect(await as(A, titles)).toEqual(["of A"]);
    expect(await as(A, () => db.selectFrom("line").select("text").execute())).toHaveLength(1);
  });

  test("outside any call there are no rows, while reference data of the module stays", async () => {
    expect(await titles()).toEqual([]);
    expect(await db.selectFrom("unit").select("code").execute()).toEqual([{ code: "kg" }]);
  });

  test("a transaction keeps the user it began with", async () => {
    const seen = await as(A, () =>
      db.transaction().execute(async (trx) => {
        return trx.selectFrom("list").select("user_id").execute();
      }),
    );
    expect(seen).toEqual([{ user_id: A }]);
  });
});

describe("migrations and the policies", () => {
  test("a later migration rewrites the rows of everybody, and new tables are protected", async () => {
    const second = migration(
      "0002_more.sql",
      `UPDATE list SET title = title || '!';
       UPDATE line SET text = text || '!';
       CREATE TABLE note (user_id uuid NOT NULL, text text NOT NULL);`,
    );
    await runMigrations(admin, SECRET, "probe", [FIRST, second]);
    // again with nothing to do: the policies stay as they are
    await runMigrations(admin, SECRET, "probe", [FIRST, second]);
    expect(await as(A, titles)).toEqual(["of A!"]);
    expect((await as(B, titles))[0]).toEndWith("!");
    await expect(as(A, () => sql`INSERT INTO note VALUES (${B}, 'x')`.execute(db))).rejects.toThrow(
      "row-level security",
    );
  });

  test("every table with data of a built-in module comes out protected", async () => {
    const entries = await readdir(BUILTIN, { withFileTypes: true });
    for (const { name: slug } of entries.filter((entry) => entry.isDirectory())) {
      const folder = `${BUILTIN}${slug}/migrations/`;
      const names = (await readdir(folder)).filter((name) => name.endsWith(".sql")).toSorted();
      const files = await Promise.all(
        names.map(async (name) => migration(name, await Bun.file(`${folder}${name}`).text())),
      );
      await provisionSchema(admin, SECRET, slug);
      await runMigrations(admin, SECRET, slug, files);
      const unguarded = await admin.query<{ relname: string }>(
        `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = $1 AND c.relkind = 'r' AND NOT (c.relrowsecurity AND c.relforcerowsecurity)`,
        [`mod_${slug}`],
      );
      expect(unguarded.rows.map((row) => row.relname)).toEqual(["_migrations"]);
    }
  }, 60_000);
});

describe("the proof an isolated host sends back", () => {
  test("names the user it was signed for, and nobody once changed, moved or old", () => {
    const ticket = issueTicket(SECRET, "probe", A, 1000);
    expect(readTicket(SECRET, "probe", ticket, 2000)).toBe(A);
    expect(readTicket(SECRET, "probe", ticket.replace(A, B), 2000)).toBeUndefined();
    expect(readTicket(SECRET, "other", ticket, 2000)).toBeUndefined();
    expect(
      readTicket(Buffer.alloc(32, 4).toString("base64"), "probe", ticket, 2000),
    ).toBeUndefined();
    expect(readTicket(SECRET, "probe", ticket, 1000 + 16 * 60_000)).toBeUndefined();
    expect(readTicket(SECRET, "probe", `${ticket}.x`, 2000)).toBeUndefined();
  });
});
