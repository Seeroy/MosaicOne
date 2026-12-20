import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { openingShares, PERSON_READS, PERSON_SHARES, withoutShares } from "@mosaic/core";
import { type HubStack, startHubStack } from "@mosaic/db/testing";
import { ManifestSchema } from "@mosaic/sdk";
import { Client, Pool, type PoolClient } from "pg";
import { issueTicket, readCallTicket, readTicket } from "./host/call-ticket.ts";
import {
  dropSchema,
  type MigrationFile,
  moduleDatabaseUrl,
  provisionSchema,
  runMigrations,
} from "./module-db.ts";
import { type ScopedPool, sharedScopedPool, userScopedPool } from "./rls/scoped-pool.ts";
import { openingOf } from "./share-entries.ts";
import { bindUser, boundShare } from "./user-binding.ts";

const SECRET = Buffer.alloc(32, 5).toString("base64");
const TASKS = new URL("../../../modules/tasks/", import.meta.url).pathname;
const NO_PRIVILEGE = "42501";
const NOT_UPDATABLE = "55000";
const CHECK_VIOLATION = "23514";
const FOREIGN_KEY = "23503";

const id = (tail: string): string => `018f0000-0000-7000-8000-${tail.padStart(12, "0")}`;
const A = id("a");
const B = id("b");
const C = id("c");
const SHARED = id("101");
const PRIVATE = id("102");
const OWN = id("103");
const SHARED_TASK = id("201");
const PRIVATE_TASK = id("202");
const LOOSE_TASK = id("203");
const OWN_TASK = id("204");

let stack: HubStack;
let admin: Pool;
let shared: Pool;
let own: ScopedPool;

/** runs inside an entry that may open shared data, on a connection with the grant opened */
async function opened<T>(
  userId: string,
  grantId: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return openingShares(PERSON_SHARES, () =>
    bindUser(
      userId,
      async () => {
        const client = await sharedScopedPool(shared, "tasks", userId, grantId).connect();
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

const titles = async (client: PoolClient): Promise<string[]> => {
  const { rows } = await client.query<{ title: string }>(
    `SELECT name AS title FROM task_list
     UNION ALL SELECT title FROM task
     UNION ALL SELECT title FROM checklist_item
     UNION ALL SELECT task_title FROM focus_session
     UNION ALL SELECT field FROM task_change
     UNION ALL SELECT day FROM day_goal
     ORDER BY 1`,
  );
  return rows.map((row) => row.title);
};

const codeOf = (error: unknown): unknown =>
  typeof error === "object" && error !== null && "code" in error ? error.code : error;

/** how many rows a write touched, or the SQLSTATE that refused it */
const outcome = (client: PoolClient, statement: string): Promise<unknown> =>
  client.query(statement).then((result) => result.rowCount, codeOf);

async function grant(
  recipient: string,
  resource: string,
  options: { owner?: string; level?: string; state?: string; space?: string; kind?: string } = {},
): Promise<string> {
  const { owner = A, level = "read", state = "active", space = "tasks", kind = "list" } = options;
  const { rows } = await admin.query<{ id: string }>(
    `INSERT INTO share_grant (owner_id, recipient_id, space, kind, resource_id, level, state)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [owner, recipient, space, kind, resource, level, state],
  );
  const created = rows[0]?.id;
  if (!created) throw new Error("no grant");
  return created;
}

const migrationsOf = async (folder: string): Promise<MigrationFile[]> => {
  const files = (await readdir(folder)).filter((name) => name.endsWith(".sql")).toSorted();
  return Promise.all(
    files.map(async (name) => {
      const sql = await Bun.file(`${folder}${name}`).text();
      return { name, sql, sha256: new Bun.CryptoHasher("sha256").update(sql).digest("hex") };
    }),
  );
};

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
  const manifest = ManifestSchema.parse(await Bun.file(`${TASKS}mosaic-module.json`).json());
  await provisionSchema(admin, SECRET, "tasks");
  await runMigrations(
    admin,
    SECRET,
    "tasks",
    await migrationsOf(`${TASKS}migrations/`),
    manifest.shares,
  );
  const url = moduleDatabaseUrl(stack.databaseUrl, SECRET, "tasks");
  // one connection each, so that a setting left on it would be seen by the next call
  own = userScopedPool(new Pool({ connectionString: url, max: 1 }));
  shared = new Pool({ connectionString: url, max: 1 });

  const list = (userId: string, listId: string, name: string) =>
    plain(userId, (client) =>
      client.query(`INSERT INTO task_list (id, user_id, name) VALUES ($1, $2, $3)`, [
        listId,
        userId,
        name,
      ]),
    );
  const task = (userId: string, taskId: string, listId: string | null, title: string) =>
    plain(userId, (client) =>
      client.query(`INSERT INTO task (id, user_id, list_id, title) VALUES ($1, $2, $3, $4)`, [
        taskId,
        userId,
        listId,
        title,
      ]),
    );
  await list(A, SHARED, "a-shared-list");
  await list(A, PRIVATE, "a-private-list");
  await list(B, OWN, "b-own-list");
  await task(A, SHARED_TASK, SHARED, "a-shared-task");
  await task(A, PRIVATE_TASK, PRIVATE, "a-private-task");
  await task(A, LOOSE_TASK, null, "a-loose-task");
  await task(B, OWN_TASK, OWN, "b-own-task");
  await plain(A, async (client) => {
    await client.query(
      `INSERT INTO checklist_item (user_id, task_id, title, position)
       VALUES ('${A}', '${SHARED_TASK}', 'a-shared-item', 0), ('${A}', '${PRIVATE_TASK}', 'a-private-item', 0)`,
    );
    await client.query(
      `INSERT INTO task_change (user_id, task_id, field) VALUES ('${A}', '${SHARED_TASK}', 'a-change')`,
    );
    await client.query(
      `INSERT INTO day_goal (user_id, day, task_id, state) VALUES ('${A}', '2026-12-06', '${SHARED_TASK}', 'pinned')`,
    );
    await client.query(
      `INSERT INTO focus_session (user_id, task_id, task_title, planned_minutes, started_at)
       VALUES ('${A}', '${SHARED_TASK}', 'a-focus', 25, now())`,
    );
  });
}, 180_000);

beforeEach(async () => {
  await admin.query("DELETE FROM share_grant");
  await admin.query(`UPDATE "user" SET blocked_at = NULL`);
});

afterAll(async () => {
  await shared?.end();
  await own?.end();
  await admin?.end();
  await stack?.release();
});

const OF_B = ["b-own-list", "b-own-task"];
const WITH_SHARED = ["a-shared-item", "a-shared-list", "a-shared-task", ...OF_B];

describe("a read grant of one list", () => {
  test("opens that list with its tasks and their items, and nothing else of the owner", async () => {
    const given = await grant(B, SHARED);
    expect(await opened(B, given, titles)).toEqual(WITH_SHARED);
  });

  test("shows nothing to a query that did not open it, on a connection that just had it open", async () => {
    const given = await grant(B, SHARED);
    await opened(B, given, titles);
    await bindUser(
      B,
      async () => {
        const client = await userScopedPool(shared).connect();
        try {
          expect(await titles(client)).toEqual(OF_B);
        } finally {
          client.release();
        }
      },
      { share: PERSON_SHARES },
    );
    expect(await plain(B, titles)).toEqual(OF_B);
  });

  test("opens nothing for a third account that names it", async () => {
    const given = await grant(B, SHARED);
    expect(await opened(C, given, titles)).toEqual([]);
  });

  test("opens nothing of a second owner, and a second grant is not opened beside the first", async () => {
    const fromA = await grant(C, SHARED);
    const fromB = await grant(C, OWN, { owner: B });
    expect(await opened(C, fromA, titles)).toEqual([
      "a-shared-item",
      "a-shared-list",
      "a-shared-task",
    ]);
    expect(await opened(C, fromB, titles)).toEqual(OF_B);
  });

  test.each([
    ["only offered", { state: "offered" }],
    ["of another space", { space: "notes" }],
    ["of another kind", { kind: "board" }],
    ["naming an owner who does not own the thing", { owner: C }],
  ])("opens nothing when the grant is %s", async (_, options) => {
    const given = await grant(B, SHARED, options);
    expect(await opened(B, given, titles)).toEqual(OF_B);
  });

  test("closes at once when it is revoked, also on a handle taken before", async () => {
    const given = await grant(B, SHARED);
    await opened(B, given, async (client) => {
      expect(await titles(client)).toEqual(WITH_SHARED);
      await admin.query("DELETE FROM share_grant WHERE id = $1", [given]);
      expect(await titles(client)).toEqual(OF_B);
    });
  });

  test.each([A, B])("closes while either side is blocked (%s)", async (blocked) => {
    const given = await grant(B, SHARED);
    await admin.query(`UPDATE "user" SET blocked_at = now() WHERE id = $1`, [blocked]);
    expect(await opened(B, given, titles)).toEqual(OF_B);
  });

  test("lets nothing be written", async () => {
    const given = await grant(B, SHARED);
    await opened(B, given, async (client) => {
      for (const statement of [
        "UPDATE task_list SET name = 'x' WHERE name LIKE 'a-%'",
        "DELETE FROM task_list WHERE name LIKE 'a-%'",
        "UPDATE task SET title = 'x' WHERE title LIKE 'a-%'",
        "DELETE FROM task WHERE title LIKE 'a-%'",
        "UPDATE checklist_item SET title = 'x' WHERE title LIKE 'a-%'",
        "DELETE FROM checklist_item WHERE title LIKE 'a-%'",
      ]) {
        expect(await outcome(client, statement)).toBe(0);
      }
      for (const statement of [
        `INSERT INTO task_list (user_id, name) VALUES ('${A}', 'x')`,
        `INSERT INTO task (user_id, list_id, title) VALUES ('${A}', '${SHARED}', 'x')`,
        `INSERT INTO checklist_item (user_id, task_id, title, position) VALUES ('${A}', '${SHARED_TASK}', 'x', 1)`,
      ]) {
        expect(await outcome(client, statement)).toBe(NO_PRIVILEGE);
      }
      // a row of one's own cannot be hung into what is shared either
      expect(
        await outcome(
          client,
          `INSERT INTO task (user_id, list_id, title) VALUES ('${B}', '${SHARED}', 'x')`,
        ),
      ).toBe(FOREIGN_KEY);
      expect(
        await outcome(
          client,
          `INSERT INTO day_goal (user_id, day, task_id, state) VALUES ('${B}', '2026-12-06', '${SHARED_TASK}', 'pinned')`,
        ),
      ).toBe(FOREIGN_KEY);
    });
  });
});

describe("a write grant, which nothing gives yet", () => {
  test("changes what lies in the thing and never the thing, its owner or what is outside", async () => {
    const given = await grant(B, SHARED, { level: "write" });
    await opened(B, given, async (client) => {
      await client.query("BEGIN");
      expect(
        await outcome(
          client,
          `INSERT INTO task (user_id, list_id, title) VALUES ('${A}', '${SHARED}', 'added')`,
        ),
      ).toBe(1);
      expect(await outcome(client, "UPDATE task SET title = 'done' WHERE title = 'added'")).toBe(1);
      expect(await outcome(client, "DELETE FROM task WHERE title = 'done'")).toBe(1);
      expect(await outcome(client, "UPDATE task_list SET name = 'x' WHERE name LIKE 'a-%'")).toBe(
        0,
      );
      expect(
        await outcome(client, "UPDATE task SET title = 'x' WHERE title = 'a-private-task'"),
      ).toBe(0);
      await client.query("ROLLBACK");
      for (const [statement, refusal] of [
        [`UPDATE task SET list_id = '${PRIVATE}' WHERE id = '${SHARED_TASK}'`, NO_PRIVILEGE],
        [`UPDATE task SET list_id = NULL WHERE id = '${SHARED_TASK}'`, NO_PRIVILEGE],
        [`UPDATE task SET user_id = '${B}' WHERE id = '${SHARED_TASK}'`, CHECK_VIOLATION],
        [
          `UPDATE task SET list_id = '${SHARED}', user_id = '${A}' WHERE id = '${OWN_TASK}'`,
          CHECK_VIOLATION,
        ],
        [
          `INSERT INTO task (user_id, list_id, title) VALUES ('${A}', '${PRIVATE}', 'x')`,
          NO_PRIVILEGE,
        ],
      ] as const) {
        expect(await outcome(client, statement)).toBe(refusal);
      }
    });
  });
});

/** the entry may write, but this handle was asked for to read, as a tool before its card is confirmed */
async function readOpened<T>(
  grantId: string,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return openingShares(PERSON_SHARES, () =>
    bindUser(
      B,
      async () => {
        const client = await sharedScopedPool(shared, "tasks", B, grantId, false).connect();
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

describe("a handle opened to read on a write grant", () => {
  test("reads what the grant covers and changes none of it", async () => {
    const given = await grant(B, SHARED, { level: "write" });
    await readOpened(given, async (client) => {
      expect(await titles(client)).toEqual(WITH_SHARED);
      await client.query("BEGIN");
      expect(
        await outcome(
          client,
          `INSERT INTO task (user_id, list_id, title) VALUES ('${A}', '${SHARED}', 'added')`,
        ),
      ).toBe(NO_PRIVILEGE);
      await client.query("ROLLBACK");
      await client.query("BEGIN");
      expect(
        await outcome(client, "UPDATE task SET title = 'x' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(0);
      expect(await outcome(client, "DELETE FROM task WHERE id = '" + SHARED_TASK + "'")).toBe(0);
      expect(
        await outcome(
          client,
          "UPDATE checklist_item SET title = 'x' WHERE title = 'a-shared-item'",
        ),
      ).toBe(0);
      await client.query("ROLLBACK");
    });
    expect(
      (
        await admin.query(
          "SELECT 1 FROM mod_tasks.task WHERE id = $1 AND title = 'a-shared-task'",
          [SHARED_TASK],
        )
      ).rowCount,
    ).toBe(1);
  });

  test("a write handle after a read one carries nothing over, and the other way round", async () => {
    const given = await grant(B, SHARED, { level: "write" });
    await opened(B, given, async (client) => {
      await client.query("BEGIN");
      expect(
        await outcome(client, "UPDATE task SET title = 'w' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(1);
      await client.query("ROLLBACK");
    });
    await readOpened(given, async (client) => {
      expect(
        await outcome(client, "UPDATE task SET title = 'w' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(0);
    });
    await opened(B, given, async (client) => {
      await client.query("BEGIN");
      expect(
        await outcome(client, "UPDATE task SET title = 'w' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(1);
      await client.query("ROLLBACK");
    });
  });

  test("the grant of a reader never writes, whatever the handle was asked for", async () => {
    const given = await grant(B, SHARED);
    await opened(B, given, async (client) => {
      expect(
        await outcome(client, "UPDATE task SET title = 'w' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(0);
      expect(
        await outcome(
          client,
          `INSERT INTO task (user_id, list_id, title) VALUES ('${A}', '${SHARED}', 'added')`,
        ),
      ).toBe(NO_PRIVILEGE);
    });
  });

  test("a row of the editor's own pointed into the shared list by id is refused", async () => {
    const given = await grant(B, SHARED, { level: "write" });
    await opened(B, given, async (client) => {
      expect(
        await outcome(
          client,
          `INSERT INTO task (user_id, list_id, title) VALUES ('${B}', '${SHARED}', 'mine in theirs')`,
        ),
      ).toBe(FOREIGN_KEY);
    });
  });

  test("a revoke is seen by the very next statement of an open write handle", async () => {
    const given = await grant(B, SHARED, { level: "write" });
    await opened(B, given, async (client) => {
      expect(
        await outcome(client, "UPDATE task SET notes = 'a' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(1);
      await admin.query("DELETE FROM share_grant WHERE id = $1", [given]);
      expect(
        await outcome(client, "UPDATE task SET notes = 'b' WHERE id = '" + SHARED_TASK + "'"),
      ).toBe(0);
      expect(
        await outcome(
          client,
          `INSERT INTO task (user_id, list_id, title) VALUES ('${A}', '${SHARED}', 'late')`,
        ),
      ).toBe(NO_PRIVILEGE);
    });
    await admin.query("UPDATE mod_tasks.task SET notes = '' WHERE id = $1", [SHARED_TASK]);
  });
});

describe("the right to open", () => {
  test("is nothing unless the entry was given it, and is never inherited", async () => {
    await bindUser(
      B,
      async () => {
        expect(boundShare()).toEqual(PERSON_SHARES);
        await bindUser(B, async () => expect(boundShare()).toBeUndefined());
      },
      { share: PERSON_SHARES },
    );
    openingShares(PERSON_SHARES, () => {
      expect(openingOf("tool.run")).toEqual(PERSON_SHARES);
      for (const entry of [
        "automation.run",
        "command.run",
        "brief",
        "counter",
        "knowledge",
        "data.export",
        "event.deliver",
        "export.call",
        "calendar.load",
        "shares.describe",
      ] as const) {
        expect(openingOf(entry)).toBeUndefined();
      }
      withoutShares(() => expect(openingOf("tool.run")).toBeUndefined());
    });
    expect(openingOf("tool.run")).toBeUndefined();
  });

  test("a connection kept past its entry is refused", async () => {
    const given = await grant(B, SHARED);
    let kept: ScopedPool | undefined;
    await bindUser(
      B,
      async () => {
        kept = sharedScopedPool(shared, "tasks", B, given);
      },
      { share: PERSON_SHARES },
    );
    const refused = /may not open shared data/;
    await expect(Promise.resolve(kept?.connect())).rejects.toThrow(refused);
    await expect(bindUser(B, async () => await kept?.connect())).rejects.toThrow(refused);
    await expect(
      bindUser(B, async () => await kept?.connect(), { share: PERSON_READS }),
    ).rejects.toThrow(refused);
  });

  test("travels to a host only inside the signed ticket", () => {
    const plainTicket = issueTicket(SECRET, "tasks", B);
    expect(readCallTicket(SECRET, "tasks", plainTicket)).toEqual({ userId: B });
    const ticket = issueTicket(SECRET, "tasks", B, Date.now(), PERSON_READS);
    expect(readCallTicket(SECRET, "tasks", ticket)).toEqual({ userId: B, share: PERSON_READS });
    expect(readTicket(SECRET, "tasks", ticket)).toBe(B);
    const [user, until, , proof] = ticket.split(".");
    for (const forged of [
      [user, until, "w", proof].join("."),
      [user, until, proof].join("."),
      [...plainTicket.split(".").slice(0, 2), "w", plainTicket.split(".")[2]].join("."),
    ]) {
      expect(readCallTicket(SECRET, "tasks", forged)).toBeUndefined();
    }
    expect(readCallTicket(SECRET, "notes", ticket)).toBeUndefined();
    const expired = issueTicket(SECRET, "tasks", B, 0, PERSON_READS);
    expect(readCallTicket(SECRET, "tasks", expired)).toBeUndefined();
  });
});

const declared = (root: string, key: string) =>
  ManifestSchema.shape.shares.parse([
    { kind: "list", title: { ru: "x", en: "x" }, entity: "list", root: { table: root, key } },
  ]);

describe("the schema of the module", () => {
  test("cannot be made to show more by its own role", async () => {
    const client = new Client({
      connectionString: moduleDatabaseUrl(stack.databaseUrl, SECRET, "tasks"),
    });
    await client.connect();
    try {
      for (const statement of [
        "DROP VIEW mosaic_share.mod_tasks",
        "CREATE VIEW mosaic_share.extra AS SELECT 1",
        "SELECT 1 FROM public.share_grant",
      ]) {
        expect(await client.query(statement).then(() => null, codeOf)).toBe(NO_PRIVILEGE);
      }
      // a view over a join takes no writes at all
      expect(
        await client
          .query("UPDATE mosaic_share.mod_tasks SET level = 'write'")
          .then(() => null, codeOf),
      ).toBe(NOT_UPDATABLE);
    } finally {
      await client.end();
    }
  });

  test("a declaration that does not fit the tables is refused", async () => {
    const files = await migrationsOf(`${TASKS}migrations/`);
    for (const [shares, reason] of [
      [declared("missing", "id"), /there is no table missing/],
      [declared("task", "list_id"), /not unique by itself/],
    ] as const) {
      await provisionSchema(admin, SECRET, "unfit");
      await expect(runMigrations(admin, SECRET, "unfit", files, shares)).rejects.toThrow(reason);
      await dropSchema(admin, "unfit");
    }
  });
});
