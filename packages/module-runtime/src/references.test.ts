import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { leaseTestStack, type TestStack } from "@mosaic/sdk/testing";
import { Pool } from "pg";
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
const SECRET = Buffer.alloc(32, 4).toString("base64");
const TASKS = new URL("../../../modules/tasks/migrations/", import.meta.url).pathname;
const FOREIGN_KEY = "23503";

const migration = (name: string, text: string): MigrationFile => ({
  name,
  sql: text,
  sha256: new Bun.CryptoHasher("sha256").update(text).digest("hex"),
});

const FIRST = migration(
  "0001_init.sql",
  `CREATE TABLE box (id int PRIMARY KEY, user_id uuid NOT NULL);
   CREATE TABLE card (
     id int PRIMARY KEY, user_id uuid NOT NULL,
     box_id int REFERENCES box ON DELETE SET NULL,
     after_id int REFERENCES card ON DELETE SET NULL);
   CREATE TABLE line (
     box_id int NOT NULL REFERENCES box ON DELETE CASCADE,
     card_id int REFERENCES card ON DELETE CASCADE);
   CREATE TABLE late (
     id int PRIMARY KEY, user_id uuid NOT NULL,
     box_id int REFERENCES box DEFERRABLE INITIALLY DEFERRED);
   CREATE TABLE entry (user_id uuid NOT NULL, box_id int NOT NULL REFERENCES box, n int NOT NULL)
     PARTITION BY RANGE (n);
   CREATE TABLE entry_low PARTITION OF entry FOR VALUES FROM (0) TO (100);
   CREATE TABLE unit (code text PRIMARY KEY);
   CREATE TABLE amount (user_id uuid NOT NULL, unit text REFERENCES unit);
   INSERT INTO unit VALUES ('kg');`,
);

let stack: TestStack;
let admin: Pool;
let url: string;
let pool: Pool;
let scoped: ReturnType<typeof userScopedPool>;

async function query(userId: string, ...statements: string[]): Promise<void> {
  await bindUser(userId, async () => {
    const client = await scoped.connect();
    try {
      await client.query("BEGIN");
      for (const statement of statements) await client.query(statement);
      await client.query("COMMIT");
    } catch (error: unknown) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  });
}

/** the SQLSTATE a refused statement ends with, null for one that went through */
const refusal = (userId: string, ...statements: string[]): Promise<unknown> =>
  query(userId, ...statements).then(
    () => null,
    (error: unknown) =>
      typeof error === "object" && error !== null && "code" in error ? error.code : error,
  );

const as = (userId: string) => (statement: string) => refusal(userId, statement);

beforeAll(async () => {
  stack = await leaseTestStack();
  url = await stack.createDatabase();
  admin = new Pool({ connectionString: url, max: 2 });
  await provisionSchema(admin, SECRET, "refs");
  await runMigrations(admin, SECRET, "refs", [FIRST]);
  pool = new Pool({ connectionString: moduleDatabaseUrl(url, SECRET, "refs"), max: 1 });
  scoped = userScopedPool(pool);
  await query(
    A,
    `INSERT INTO box VALUES (1, '${A}')`,
    `INSERT INTO card VALUES (1, '${A}', 1, NULL)`,
  );
  await query(
    B,
    `INSERT INTO box VALUES (2, '${B}')`,
    `INSERT INTO card VALUES (2, '${B}', 2, NULL)`,
  );
}, 120_000);

afterAll(async () => {
  await pool?.end();
  await admin?.end();
  await stack?.release();
});

describe("a row of one's own that names a row of somebody else", () => {
  const b = as(B);

  test("is refused on insert and on update, as an id that is nowhere is", async () => {
    expect(await b(`INSERT INTO card VALUES (10, '${B}', 1, NULL)`)).toBe(FOREIGN_KEY);
    expect(await b(`INSERT INTO card VALUES (10, '${B}', 999, NULL)`)).toBe(FOREIGN_KEY);
    expect(await b("UPDATE card SET box_id = 1 WHERE id = 2")).toBe(FOREIGN_KEY);
    expect(await b("UPDATE card SET after_id = 1 WHERE id = 2")).toBe(FOREIGN_KEY);
  });

  test("is refused through an optional key of a table with no user of its own", async () => {
    expect(await b("INSERT INTO line VALUES (2, 1)")).toBe(FOREIGN_KEY);
    expect(await b("INSERT INTO line VALUES (2, 2)")).toBeNull();
    expect(await b("UPDATE line SET card_id = 1")).toBe(FOREIGN_KEY);
  });

  test("is refused by a deferred key at the end, and by a partition", async () => {
    expect(await b(`INSERT INTO late VALUES (1, '${B}', 1)`)).toBe(FOREIGN_KEY);
    expect(await b(`INSERT INTO entry VALUES ('${B}', 1, 5)`)).toBe(FOREIGN_KEY);
    expect(await b(`INSERT INTO entry_low VALUES ('${B}', 1, 5)`)).toBe(FOREIGN_KEY);
    expect(await b(`INSERT INTO entry VALUES ('${B}', 2, 5)`)).toBeNull();
  });

  test("while own rows, reference data and rows that arrive together pass", async () => {
    expect(
      await b(`INSERT INTO card VALUES (11, '${B}', 2, 12), (12, '${B}', NULL, 2)`),
    ).toBeNull();
    expect(await b(`INSERT INTO amount VALUES ('${B}', 'kg')`)).toBeNull();
    expect(
      await refusal(
        B,
        `INSERT INTO late VALUES (2, '${B}', 3)`,
        `INSERT INTO box VALUES (3, '${B}')`,
      ),
    ).toBeNull();
    expect(await b("UPDATE card SET after_id = NULL WHERE id = 11")).toBeNull();
    expect(await b("DELETE FROM card WHERE id = 12")).toBeNull();
  });

  test("never reached the account it was aimed at", async () => {
    const cards = await bindUser(A, async () => {
      const client = await scoped.connect();
      try {
        return (await client.query("SELECT id FROM card ORDER BY id")).rows;
      } finally {
        client.release();
      }
    });
    expect(cards).toEqual([{ id: 1 }]);
  });
});

describe("the guards across migrations", () => {
  test("a later migration may rename a guarded column and the guard follows", async () => {
    await runMigrations(admin, SECRET, "refs", [
      FIRST,
      migration(
        "0002_rename.sql",
        `ALTER TABLE card RENAME COLUMN box_id TO shelf_id;
         UPDATE card SET shelf_id = shelf_id;
         INSERT INTO card VALUES (20, '${A}', 1, NULL);`,
      ),
    ]);
    expect(await as(B)("UPDATE card SET shelf_id = 1 WHERE id = 2")).toBe(FOREIGN_KEY);
    expect(await as(B)("UPDATE card SET shelf_id = 2 WHERE id = 2")).toBeNull();
  });

  test("one function a key stays, however often the tables are looked at", async () => {
    await runMigrations(admin, SECRET, "refs", [FIRST]);
    const { rows } = await admin.query(
      "SELECT count(*)::int AS n FROM pg_proc WHERE pronamespace = 'mod_refs'::regnamespace AND proname LIKE 'mosaic_ref_%'",
    );
    expect(rows).toEqual([{ n: 6 }]);
  });

  test("the tables of Tasks refuse a task, a goal or a session aimed at somebody else", async () => {
    const files = (await readdir(TASKS)).filter((name) => name.endsWith(".sql")).toSorted();
    const migrations = await Promise.all(
      files.map(async (name) => migration(name, await Bun.file(`${TASKS}${name}`).text())),
    );
    await provisionSchema(admin, SECRET, "tasks");
    await runMigrations(admin, SECRET, "tasks", migrations);
    const tasks = new Pool({ connectionString: moduleDatabaseUrl(url, SECRET, "tasks"), max: 1 });
    scoped = userScopedPool(tasks);
    const list = "018f0000-0000-7000-8000-000000000101";
    const task = "018f0000-0000-7000-8000-000000000102";
    try {
      await query(
        A,
        `INSERT INTO task_list (id, user_id, name) VALUES ('${list}', '${A}', 'Acme')`,
        `INSERT INTO task (id, user_id, list_id, title) VALUES ('${task}', '${A}', '${list}', 'x')`,
      );
      const b = as(B);
      for (const statement of [
        `INSERT INTO task (user_id, list_id, title) VALUES ('${B}', '${list}', 'y')`,
        `INSERT INTO checklist_item (user_id, task_id, title, position) VALUES ('${B}', '${task}', 'y', 0)`,
        `INSERT INTO task_change (user_id, task_id, field) VALUES ('${B}', '${task}', 'due_on')`,
        `INSERT INTO day_goal (user_id, day, task_id, state) VALUES ('${B}', '2026-12-06', '${task}', 'pinned')`,
        `INSERT INTO focus_session (user_id, task_id, planned_minutes, started_at) VALUES ('${B}', '${task}', 25, now())`,
      ]) {
        expect(await b(statement)).toBe(FOREIGN_KEY);
      }
    } finally {
      await tasks.end();
    }
  });
});
