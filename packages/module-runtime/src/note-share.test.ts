import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { openingShares, PERSON_SHARES } from "@mosaic/core";
import { type HubStack, startHubStack } from "@mosaic/db/testing";
import { ManifestSchema } from "@mosaic/sdk";
import { Pool, type PoolClient } from "pg";
import {
  type MigrationFile,
  moduleDatabaseUrl,
  provisionSchema,
  runMigrations,
} from "./module-db.ts";
import { type ScopedPool, sharedScopedPool, userScopedPool } from "./rls/scoped-pool.ts";
import { bindUser } from "./user-binding.ts";

// one note of a record kind: a writer changes its text and nothing else, and no other note of the owner is reached

const SECRET = Buffer.alloc(32, 7).toString("base64");
const NOTES = new URL("../../../modules/notes/", import.meta.url).pathname;
const CHECK_VIOLATION = "23514";

const id = (tail: string): string => `018f0000-0000-7000-8000-${tail.padStart(12, "0")}`;
const A = id("a");
const B = id("b");
const C = id("c");
const SHARED = id("301");
const PRIVATE = id("302");
const OWN = id("303");

let stack: HubStack;
let admin: Pool;
let shared: Pool;
let own: ScopedPool;

async function opened<T>(
  userId: string,
  grantId: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return openingShares(PERSON_SHARES, () =>
    bindUser(
      userId,
      async () => {
        const client = await sharedScopedPool(shared, "notes", userId, grantId).connect();
        try {
          return await work(client);
        } finally {
          client.release();
        }
      },
      { share: PERSON_SHARES },
    ),
  );
}

async function plain<T>(userId: string, work: (client: PoolClient) => Promise<T>): Promise<T> {
  return bindUser(userId, async () => {
    const client = await own.connect();
    try {
      return await work(client);
    } finally {
      client.release();
    }
  });
}

const codeOf = (error: unknown): unknown =>
  typeof error === "object" && error !== null && "code" in error ? error.code : error;
const outcome = (client: PoolClient, statement: string): Promise<unknown> =>
  client.query(statement).then((result) => result.rowCount, codeOf);

const titles = async (client: PoolClient): Promise<string[]> =>
  (await client.query<{ title: string }>("SELECT title FROM note ORDER BY title")).rows.map(
    (row) => row.title,
  );

async function grant(recipient: string, resource: string, level: string): Promise<string> {
  const { rows } = await admin.query<{ id: string }>(
    `INSERT INTO share_grant (owner_id, recipient_id, space, kind, resource_id, level, state)
     VALUES ($1, $2, 'notes', 'note', $3, $4, 'active') RETURNING id`,
    [A, recipient, resource, level],
  );
  const created = rows[0]?.id;
  if (!created) throw new Error("no grant");
  return created;
}

const migrationsOf = async (folder: string): Promise<MigrationFile[]> =>
  Promise.all(
    (await readdir(folder))
      .filter((name) => name.endsWith(".sql"))
      .toSorted()
      .map(async (name) => {
        const sql = await Bun.file(`${folder}${name}`).text();
        return { name, sql, sha256: new Bun.CryptoHasher("sha256").update(sql).digest("hex") };
      }),
  );

beforeAll(async () => {
  stack = await startHubStack();
  admin = new Pool({ connectionString: stack.databaseUrl, max: 2 });
  for (const [userId, telegramId] of [
    [A, 1],
    [B, 2],
    [C, 3],
  ] as const) {
    await admin.query(`INSERT INTO "user" (id, telegram_id, updated_at) VALUES ($1, $2, now())`, [
      userId,
      telegramId,
    ]);
  }
  const manifest = ManifestSchema.parse(await Bun.file(`${NOTES}mosaic-module.json`).json());
  await provisionSchema(admin, SECRET, "notes");
  await runMigrations(
    admin,
    SECRET,
    "notes",
    await migrationsOf(`${NOTES}migrations/`),
    manifest.shares,
  );
  const url = moduleDatabaseUrl(stack.databaseUrl, SECRET, "notes");
  own = userScopedPool(new Pool({ connectionString: url, max: 1 }));
  shared = new Pool({ connectionString: url, max: 1 });
}, 180_000);

beforeEach(async () => {
  await admin.query("DELETE FROM share_grant");
  await admin.query(`UPDATE "user" SET blocked_at = NULL`);
  await plain(A, async (client) => {
    await client.query("DELETE FROM note");
    await client.query(
      `INSERT INTO note (id, user_id, title, body, pinned) VALUES
       ('${SHARED}', '${A}', 'a-shared', 'text', false), ('${PRIVATE}', '${A}', 'a-private', 'text', false)`,
    );
    await client.query(
      `INSERT INTO note_attachment (note_id, artifact_id, name, position)
       VALUES ('${SHARED}', '${id("901")}', 'a-shared-file', 0), ('${PRIVATE}', '${id("902")}', 'a-private-file', 0)`,
    );
  });
  await plain(B, async (client) => {
    await client.query("DELETE FROM note");
    await client.query(`INSERT INTO note (id, user_id, title) VALUES ('${OWN}', '${B}', 'b-own')`);
  });
});

afterAll(async () => {
  await shared?.end();
  await own?.end();
  await admin?.end();
  await stack?.release();
});

describe("a note of a record kind", () => {
  test("with a read grant shows that note and no other of the owner, and takes no write", async () => {
    const given = await grant(B, SHARED, "read");
    expect(
      await opened(B, given, async (client) => {
        expect(await titles(client)).toEqual(["a-shared", "b-own"]);
        const writes = [
          `UPDATE note SET title = 'x' WHERE id = '${SHARED}'`,
          `DELETE FROM note WHERE id = '${SHARED}'`,
          `UPDATE note SET title = 'x' WHERE id = '${PRIVATE}'`,
        ];
        const results: unknown[] = [];
        for (const sql of writes) results.push(await outcome(client, sql));
        return results;
      }),
    ).toEqual([0, 0, 0]);
  });

  test("with a write grant changes the text and the title, and only of that note", async () => {
    const given = await grant(B, SHARED, "write");
    await opened(B, given, async (client) => {
      expect(
        await outcome(
          client,
          `UPDATE note SET title = 'edited', body = 'new' WHERE id = '${SHARED}'`,
        ),
      ).toBe(1);
      expect(await outcome(client, `UPDATE note SET body = 'x' WHERE id = '${PRIVATE}'`)).toBe(0);
      expect(await outcome(client, `DELETE FROM note WHERE id = '${SHARED}'`)).toBe(0);
      expect(
        await outcome(
          client,
          `INSERT INTO note (user_id, title) VALUES ('${A}', 'forged by the writer')`,
        ),
      ).toBe(codeOf({ code: "42501" }));
    });
    const after = await plain(A, async (client) => titles(client));
    expect(after).toEqual(["a-private", "edited"]);
  });

  test("keeps the pin, the archive, the tags and the source with the owner, and the owner of the row", async () => {
    const given = await grant(B, SHARED, "write");
    await opened(B, given, async (client) => {
      for (const set of [
        "pinned = true",
        "archived_at = now()",
        "tags = '{x}'",
        "source_type = 'a/b', source_id = '1', source_label = 'l', source_key = 'k'",
        `user_id = '${B}'`,
      ]) {
        expect(await outcome(client, `UPDATE note SET ${set} WHERE id = '${SHARED}'`)).toBe(
          CHECK_VIOLATION,
        );
      }
    });
    // the owner is not held by it, nor is a migration with nothing opened
    await plain(A, (client) =>
      client.query(`UPDATE note SET pinned = true WHERE id = '${SHARED}'`),
    );
    await admin.query(`UPDATE mod_notes.note SET pinned = false WHERE id = '${SHARED}'`);
  });

  test("hides the files of the note: a table without its own user_id follows only a note of the user", async () => {
    const given = await grant(B, SHARED, "write");
    const seen = await opened(B, given, (client) =>
      client.query<{ name: string }>("SELECT name FROM note_attachment"),
    );
    expect(seen.rows).toEqual([]);
    expect(await opened(B, given, (client) => outcome(client, "DELETE FROM note_attachment"))).toBe(
      0,
    );
    expect(
      (await plain(A, (client) => client.query("SELECT 1 FROM note_attachment"))).rowCount,
    ).toBe(2);
  });

  test("opens nothing to a query that did not open it, or to a stranger", async () => {
    const given = await grant(B, SHARED, "write");
    await opened(B, given, titles);
    expect(await plain(B, titles)).toEqual(["b-own"]);
    expect(await plain(C, titles)).toEqual([]);
    expect(
      await opened(C, given, async (client) => titles(client)).catch((error: unknown) => error),
    ).toEqual([]);
  });

  test("a grant of another note opens that note and not this one", async () => {
    const given = await grant(B, PRIVATE, "write");
    expect(await opened(B, given, titles)).toEqual(["a-private", "b-own"]);
  });

  test("a blocked owner or recipient closes it and unblocking brings it back", async () => {
    const given = await grant(B, SHARED, "write");
    await admin.query(`UPDATE "user" SET blocked_at = now() WHERE id = $1`, [A]);
    expect(await opened(B, given, titles)).toEqual(["b-own"]);
    await admin.query(`UPDATE "user" SET blocked_at = NULL WHERE id = $1`, [A]);
    await admin.query(`UPDATE "user" SET blocked_at = now() WHERE id = $1`, [B]);
    expect(await opened(B, given, titles)).toEqual(["b-own"]);
    await admin.query(`UPDATE "user" SET blocked_at = NULL WHERE id = $1`, [B]);
    expect(await opened(B, given, titles)).toEqual(["a-shared", "b-own"]);
  });
});
