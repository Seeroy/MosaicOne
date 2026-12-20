import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { ARTIFACT_STORAGE, type ArtifactStorage } from "@mosaic/artifacts";
import { type Database, PRISMA, runAsSystem } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Queue } from "bullmq";
import { unzipSync } from "fflate";
import Redis from "ioredis";
import { z } from "zod";
import { type ApiHarness, signIn, startApi } from "./harness.ts";
import { addUser, EVERYTHING, rowsOf } from "./isolation/seed.ts";

// deleting an account takes everything of it and nothing of anybody else (ADR-0081)

setDefaultTimeout(120_000);

interface Person {
  userId: string;
  cookie: string;
  name: string;
  /** a word that only this account's data holds */
  tag: string;
}

let api: ApiHarness;
let prisma: Database;
let manager: ModuleManager;
let storage: ArtifactStorage;
let admin: { cookie: string; userId: string };
let vera: Person;
let walt: Person;
let xena: Person;
const keysOf: Record<string, string[]> = {};
let veraList = "";

const call = (cookie: string, method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const context = (userId: string) => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });
const Id = z.object({ id: z.string() });
const TableName = z.object({ table_schema: z.string(), table_name: z.string() });
const DisplayName = z.object({ display_name: z.string().nullable() });
const JobOwner = z.object({ userId: z.string() });

async function person(telegramId: bigint, name: string, tag: string): Promise<Person> {
  const made = await addUser(prisma, telegramId, EVERYTHING);
  await runAsSystem(() =>
    prisma.user.update({ where: { id: made.userId }, data: { displayName: name } }),
  );
  return { ...made, name, tag };
}

const sql = (text: string, values: unknown[] = []) => api.admin.query(text, values);

/** a little of everything an account can have, each row marked with its own tag */
async function seed(who: Person): Promise<void> {
  const made = async (method: string, path: string, body: unknown): Promise<string> => {
    const reply = await call(who.cookie, method, path, body);
    if (!reply.ok) throw new Error(`${method} ${path}: ${reply.status} ${await reply.text()}`);
    return Id.parse(await reply.json()).id;
  };
  const artifact = await made("POST", "/artifacts", {
    kind: "document",
    title: who.tag,
    content: who.tag,
  });
  await made("POST", "/projects", { title: who.tag });
  const calendar = await made("POST", "/calendar/calendars", { name: who.tag });
  await made("POST", "/calendar/events", {
    calendarId: calendar,
    title: who.tag,
    start: "2030-01-02T10:00",
    end: "2030-01-02T11:00",
  });
  const memory = await call(who.cookie, "PUT", "/memory/file", {
    path: `${who.tag}.md`,
    content: who.tag,
  });
  expect(memory.ok).toBe(true);
  const conversation = Id.parse(
    await (await call(who.cookie, "GET", "/conversations/main")).json(),
  ).id;
  const note = z
    .object({ id: z.string() })
    .loose()
    .parse(
      await manager.callTool(
        "notes.create",
        { title: who.tag, body: who.tag },
        context(who.userId),
      ),
    );
  await manager.callTool(
    "tasks.create",
    { title: who.tag, list: `${who.tag}-list` },
    context(who.userId),
  );

  // a table of the module with no `user_id` of its own, reached through its parent
  const job = await sql(
    `INSERT INTO mod_notes.import_job (user_id, source, file_name, bytes, chunks) VALUES ($1, 'keep', $2, 4, 1) RETURNING id`,
    [who.userId, `${who.tag}.zip`],
  );
  await sql(`INSERT INTO mod_notes.import_chunk (import_id, n, data) VALUES ($1, 0, $2)`, [
    job.rows[0]?.id,
    Buffer.from(who.tag),
  ]);
  await sql(
    `INSERT INTO mod_notes.note_attachment (note_id, artifact_id, name, position) VALUES ($1, $2, $3, 0)`,
    [note.id, artifact, `${who.tag}.txt`],
  );

  const message = await sql(
    `INSERT INTO message (user_id, conversation_id, role, channel, text) VALUES ($1, $2, 'user', 'web', $3) RETURNING id`,
    [who.userId, conversation, who.tag],
  );
  // a run that is going on while the account is deleted
  await sql(
    `INSERT INTO agent_run (user_id, conversation_id, trigger_message_id, status, started_at, heartbeat_at)
     VALUES ($1, $2, $3, 'running', now(), now())`,
    [who.userId, conversation, message.rows[0]?.id],
  );
  await sql(
    `INSERT INTO scheduled_fire (user_id, source, key, fire_at, time_zone, title) VALUES ($1, 'core', $2, now() + interval '1 day', 'UTC', $3)`,
    [who.userId, who.tag, who.tag],
  );
  await sql(`INSERT INTO notification (user_id, source, title, body) VALUES ($1, 'core', $2, $2)`, [
    who.userId,
    who.tag,
  ]);
  await sql(
    `INSERT INTO outbox_event (user_id, type, version, source, actor_type, payload) VALUES ($1, 'seed.made', 1, 'core', 'system', $2::jsonb)`,
    [who.userId, JSON.stringify({ tag: who.tag })],
  );
  await sql(
    `INSERT INTO module_user_secret (user_id, module_slug, name, sealed, updated_at) VALUES ($1, 'notes', 'token', $2, now())`,
    [who.userId, `SEALED-${who.tag}`],
  );
  await sql(
    `INSERT INTO module_kv (user_id, module_slug, key, value, updated_at) VALUES ($1, 'notes', 'pinned', $2::jsonb, now())`,
    [who.userId, JSON.stringify(who.tag)],
  );
  const draft = join(api.dataDir, "studio", who.userId, "plants/node_modules/draft/src/backend");
  await mkdir(draft, { recursive: true });
  await Bun.write(join(draft, "index.ts"), `export const mark = "${who.tag}";`);

  keysOf[who.userId] = (
    await sql(`SELECT storage_key FROM artifact_version WHERE user_id = $1`, [who.userId])
  ).rows
    .map((row: { storage_key: string }) => row.storage_key)
    .filter((key: string) => !key.startsWith("inline/"));
}

beforeAll(async () => {
  api = await startApi({ worker: true });
  const cookie = await signIn(api);
  prisma = api.app.get(PRISMA);
  for (const id of ["notes", "tasks"]) {
    expect(
      await api.installModule(
        new URL(`../../../modules/${id}/`, import.meta.url).pathname,
        "builtin",
      ),
    ).toBe("active");
  }
  manager = api.app.get(ModuleManager, { strict: false });
  storage = api.app.get<ArtifactStorage>(ARTIFACT_STORAGE, { strict: false });
  admin = {
    cookie,
    userId: String((await sql(`SELECT id FROM "user" WHERE role = 'administrator'`)).rows[0]?.id),
  };
  vera = await person(720001n, "Vera Acme", "veratag");
  walt = await person(720002n, "Walt Acme", "walttag");
  xena = await person(720003n, "Xena Acme", "xenatag");
  for (const who of [vera, walt, xena]) await seed(who);
  expect(keysOf[vera.userId]?.length).toBeGreaterThan(0);

  const lists = z
    .object({ lists: z.array(z.object({ id: z.string(), name: z.string() })) })
    .parse(await manager.callTool("tasks.lists", {}, context(vera.userId))).lists;
  veraList = lists.find((list) => list.name === "veratag-list")?.id ?? "";
  const waltLists = z
    .object({ lists: z.array(z.object({ id: z.string(), name: z.string() })) })
    .parse(await manager.callTool("tasks.lists", {}, context(walt.userId))).lists;
  // vera gives walt a list, walt gives vera one, and both accept
  for (const [from, to, resourceId] of [
    [vera, walt, veraList],
    [walt, vera, waltLists.find((list) => list.name === "walttag-list")?.id ?? ""],
  ] as const) {
    const offered = await call(from.cookie, "POST", "/sharing/offers", {
      recipientId: to.userId,
      space: "tasks",
      kind: "list",
      resourceId,
    });
    expect(offered.status).toBe(201);
    const grant = Id.parse(await offered.json()).id;
    expect((await call(to.cookie, "POST", `/sharing/${grant}/accept`)).status).toBe(204);
  }
  // a line vera's edit of walt's list left in walt's journal
  await sql(
    `INSERT INTO audit_log (user_id, action, category, source, actor, result, details)
     VALUES ($1, 'module.tasks.shared_edit', 'module', 'web', 'system', 'success', $2::jsonb)`,
    [walt.userId, JSON.stringify({ by: vera.name, byId: vera.userId, shared: "list" })],
  );
}, 300_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const exists = async (userId: string): Promise<boolean> =>
  (await sql(`SELECT 1 FROM "user" WHERE id = $1`, [userId])).rowCount === 1;

/** every row of every table of the core and of the modules that mentions the id, but for the lines kept on purpose */
async function mentions(id: string, skip: readonly string[] = []): Promise<string[]> {
  const tables = await sql(
    `SELECT table_schema, table_name FROM information_schema.tables
     WHERE table_type = 'BASE TABLE' AND (table_schema = 'public' OR table_schema LIKE 'mod\\_%')`,
  );
  const found: string[] = [];
  for (const { table_schema, table_name } of TableName.array().parse(tables.rows)) {
    if (["deleted_account", "admin_audit_log", ...skip].includes(table_name)) continue;
    // the administrator's own line about an account is the kept entry: its id and no content
    const kept =
      table_name === "audit_log" ? " AND x.resource_type IS DISTINCT FROM 'account'" : "";
    const hit = await sql(
      `SELECT count(*)::int AS n FROM "${table_schema}"."${table_name}" x WHERE x::text LIKE $1${kept}`,
      [`%${id}%`],
    );
    if (Number(hit.rows[0]?.n) > 0) found.push(`${table_schema}.${table_name}`);
  }
  return found;
}

const text = (files: Record<string, Uint8Array>): string =>
  Object.entries(files)
    .map(([path, bytes]) => `${path}\n${new TextDecoder().decode(bytes)}`)
    .join("\n");

async function exportOf(who: Person): Promise<Record<string, Uint8Array>> {
  const queued = await call(who.cookie, "POST", "/data/export", {});
  expect(queued.status).toBe(202);
  const id = Id.parse(await queued.json()).id;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const list = z
      .object({ exports: z.array(z.object({ id: z.string(), status: z.string() })) })
      .parse(await (await call(who.cookie, "GET", "/data/exports")).json());
    const found = list.exports.find((item) => item.id === id);
    if (found?.status === "ready") break;
    if (found?.status === "failed") throw new Error("the export failed");
    await Bun.sleep(150);
  }
  const file = await call(who.cookie, "POST", `/data/exports/${id}/download`, {});
  expect(file.status).toBe(200);
  return unzipSync(new Uint8Array(await file.arrayBuffer()));
}

describe("export", () => {
  test("holds the account's own rows, tables reached through a parent and the shares, and nothing of others", async () => {
    const before = Number((await sql(`SELECT count(*) AS n FROM artifact`)).rows[0]?.n);
    const files = await exportOf(vera);
    const all = text(files);
    // what she was told about his list is in her notices and journal, which name it on purpose
    const mine = text(
      Object.fromEntries(
        Object.entries(files).filter(
          ([path]) => !["notifications.json", "audit.json", "shares.json"].includes(path),
        ),
      ),
    );
    expect(all).toContain(vera.tag);
    // the tables of a module without `user_id` come out through their parent
    expect(files["modules/notes/import_chunk.json"]).toBeDefined();
    expect(all).toContain(`${vera.tag}.txt`);
    expect(files["shares.json"]).toBeDefined();
    expect(all).toContain(walt.name);
    for (const other of [walt, xena]) {
      expect(mine).not.toContain(other.tag);
      expect(all).not.toContain(other.userId);
    }
    // keys and secrets stay out
    expect(all).not.toContain(`SEALED-${vera.tag}`);
    // an archive is no file of the account: nothing is added to the library that the quota counts
    expect(Number((await sql(`SELECT count(*) AS n FROM artifact`)).rows[0]?.n)).toBe(before);
  });

  test("an export of another account holds nothing of the first, shared lists included", async () => {
    const files = await exportOf(walt);
    // his journal and notices name her and her list on purpose: they are what he was told
    for (const own of ["notifications.json", "audit.json", "shares.json"]) delete files[own];
    const all = text(files);
    expect(all).toContain(walt.tag);
    expect(all).not.toContain(vera.tag);
    expect(all).not.toContain(vera.userId);
  });
});

describe("what is refused", () => {
  test("a wrong word deletes nothing, and a stranger cannot name another account's route", async () => {
    const reply = await call(xena.cookie, "POST", "/account/delete", { confirm: "yes" });
    expect(reply.status).toBe(422);
    expect(await exists(xena.userId)).toBe(true);
    expect(
      (await call(xena.cookie, "POST", `/accounts/${vera.userId}/delete`, { confirm: "x" })).status,
    ).toBe(403);
    expect(await exists(vera.userId)).toBe(true);
  });

  test("the last administrator cannot delete itself, by itself or through the list", async () => {
    for (const reply of [
      await call(admin.cookie, "POST", "/account/delete", { confirm: "delete" }),
      await call(admin.cookie, "POST", `/accounts/${admin.userId}/delete`, { confirm: "x" }),
    ]) {
      expect([409, 422]).toContain(reply.status);
    }
    const name = DisplayName.parse(
      (await sql(`SELECT display_name FROM "user" WHERE id = $1`, [admin.userId])).rows[0],
    );
    const typed = name.display_name ?? `#${admin.userId.slice(-4)}`;
    const reply = await call(admin.cookie, "POST", `/accounts/${admin.userId}/delete`, {
      confirm: typed,
    });
    expect(reply.status).toBe(409);
    expect(await reply.text()).toContain("ACCOUNT_IS_LAST_ADMINISTRATOR");
    expect(await exists(admin.userId)).toBe(true);
    expect((await call(admin.cookie, "GET", "/accounts")).status).toBe(200);
  });
});

// the worker settles delivery of notices meanwhile, so these are left out of the picture
const without = (rows: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(rows).filter(([table]) => table !== "public.notification"));

describe("the administrator deletes a blocked account", () => {
  test("the name has to be typed, then nothing of the account is left and the others are as they were", async () => {
    const waltBefore = await rowsOf(api.admin, walt.userId);
    expect((await call(admin.cookie, "POST", `/accounts/${xena.userId}/block`)).status).toBe(200);
    const wrong = await call(admin.cookie, "POST", `/accounts/${xena.userId}/delete`, {
      confirm: "Walt Acme",
    });
    expect(wrong.status).toBe(422);
    expect(await exists(xena.userId)).toBe(true);

    const done = await call(admin.cookie, "POST", `/accounts/${xena.userId}/delete`, {
      confirm: "xena acme",
    });
    expect(done.status).toBe(200);
    expect(await exists(xena.userId)).toBe(false);
    expect(await mentions(xena.userId)).toEqual([]);
    // what others were told about her list is theirs: notices and journals are left out of the search for her words
    expect(await mentions(xena.tag, ["notification", "audit_log"])).toEqual([]);
    for (const key of keysOf[xena.userId] ?? []) expect(await storage.get(key)).toBeNull();
    expect(without(await rowsOf(api.admin, walt.userId))).toEqual(without(waltBefore));
    const kept = await sql(
      `SELECT role, "by", by_id, counts FROM deleted_account WHERE account_id = $1`,
      [xena.userId],
    );
    expect(kept.rows[0]).toMatchObject({ role: "user", by: "administrator", by_id: admin.userId });
    expect(JSON.stringify(kept.rows[0])).not.toContain(xena.tag);
    // an account that is gone is not found a second time
    expect(
      (await call(admin.cookie, "POST", `/accounts/${xena.userId}/delete`, { confirm: "x" }))
        .status,
    ).toBe(404);
  });
});

describe("a person deletes their own account", () => {
  test("nothing of it is left in the database, the store, the disk, the queues or the schedules", async () => {
    const queue = new Queue("deletion-test", { connection: { url: api.redisUrl } });
    await queue.add("work", { userId: vera.userId, text: vera.tag });
    await queue.add("work", { userId: walt.userId, text: walt.tag });
    const redis = new Redis(api.redisUrl);
    await redis.set(`limit:${vera.userId}`, "1");

    const waltBefore = await rowsOf(api.admin, walt.userId);
    const adminBefore = await rowsOf(api.admin, admin.userId);
    const keys = keysOf[vera.userId] ?? [];
    expect(await Promise.all(keys.map((key) => storage.get(key)))).not.toContain(null);

    const done = await call(vera.cookie, "POST", "/account/delete", { confirm: "Удалить" });
    expect(done.status).toBe(200);
    const counts = z.object({ deleted: z.record(z.string(), z.number()) }).parse(await done.json());
    expect(counts.deleted["user"]).toBe(1);

    expect(await exists(vera.userId)).toBe(false);
    expect(await mentions(vera.userId)).toEqual([]);
    expect(await mentions(vera.tag, ["notification", "audit_log"])).toEqual([]);
    for (const table of ["audit_log", "notification"])
      expect(
        (await sql(`SELECT count(*)::int AS n FROM ${table} WHERE user_id = $1`, [vera.userId]))
          .rows[0]?.n,
      ).toBe(0);
    expect(
      (await sql(`SELECT count(*)::int AS n FROM "user" WHERE telegram_id = 720001`)).rows[0]?.n,
    ).toBe(0);
    for (const table of [
      "scheduled_fire",
      "outbox_event",
      "notification",
      "agent_run",
      "share_grant",
      "session",
    ]) {
      const column = table === "share_grant" ? "owner_id = $1 OR recipient_id" : "user_id";
      expect(
        (await sql(`SELECT count(*)::int AS n FROM ${table} WHERE ${column} = $1`, [vera.userId]))
          .rows[0]?.n,
      ).toBe(0);
    }
    for (const key of keys) expect(await storage.get(key)).toBeNull();
    expect(await Bun.file(join(api.dataDir, "studio", vera.userId)).exists()).toBe(false);
    expect(await redis.exists(`limit:${vera.userId}`)).toBe(0);
    const left = (await queue.getJobs(["waiting", "delayed", "completed", "failed"])).map(
      (job) => JobOwner.parse(job.data).userId,
    );
    expect(left).toEqual([walt.userId]);
    await queue.obliterate({ force: true });
    await queue.close();
    redis.disconnect();

    // her session went with her
    expect((await call(vera.cookie, "GET", "/auth/account")).status).toBe(401);
    // the others are as they were: the hub's administrator and the other person
    expect(await rowsOf(api.admin, admin.userId)).toEqual(adminBefore);
    const waltAfter = await rowsOf(api.admin, walt.userId);
    for (const [table, value] of Object.entries(waltBefore)) {
      if (/(^|\.)(audit_log|notification|share_grant|outbox_event)$/.test(table)) continue;
      expect([table, waltAfter[table]]).toEqual([table, value]);
    }
    // what she did in his list stays his, with her name taken from his journal
    const journal = JSON.stringify(
      (
        await sql(`SELECT action, resource_name, details FROM audit_log WHERE user_id = $1`, [
          walt.userId,
        ])
      ).rows,
    );
    expect(journal).not.toContain(vera.name);
    expect(journal).toContain("Удалённый аккаунт");
    expect(
      (
        await sql(
          `SELECT count(*)::int AS n FROM notification WHERE user_id = $1 AND title LIKE $2`,
          [walt.userId, `%${vera.name}%`],
        )
      ).rows[0]?.n,
    ).toBe(0);
    // grants on both sides are gone and walt's list is still his
    expect((await call(walt.cookie, "GET", "/sharing/received")).status).toBe(200);
    expect(
      JSON.stringify(await manager.callTool("tasks.lists", {}, context(walt.userId))),
    ).toContain("walttag-list");
    const kept = await sql(`SELECT role, "by", by_id FROM deleted_account WHERE account_id = $1`, [
      vera.userId,
    ]);
    expect(kept.rows[0]).toMatchObject({ role: "user", by: "self", by_id: null });
    expect(waltAfter["share_grant"]).toBe("0 ");
    expect(await mentions(walt.tag)).not.toEqual([]);
  });
});
