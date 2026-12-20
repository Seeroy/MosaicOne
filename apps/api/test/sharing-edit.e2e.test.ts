import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import {
  ASSISTANT_CONFIRMED,
  ASSISTANT_READS,
  type Database,
  hashToken,
  openingShares,
  PERSON_SHARES,
  PRISMA,
  runAsSystem,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi } from "./harness.ts";
import { addUser, EVERYTHING } from "./isolation/seed.ts";

// an editor changes what lies inside one shared list, as the owner's data, and nothing else (ADR-0079, M4b)

setDefaultTimeout(120_000);

const MARK = "okapi-owner-text";
const PRIVATE_MARK = "tapir-private-text";
const EDIT_MARK = "lynx-editor-text";

type Account = { userId: string; cookie: string };

let api: ApiHarness;
let prisma: Database;
let manager: ModuleManager;
let owner: Account;
let editor: Account;
let reader: Account;
let stranger: Account;
let listId = "";
let privateListId = "";
let privateTaskId = "";
let looseTaskId = "";
let seedTaskId = "";
let editorGrant = "";
let readerGrant = "";

const call = (cookie: string, method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const context = (userId: string) => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });

const count = async (sql: string, values: unknown[] = []): Promise<number> =>
  Number(
    (await api.admin.query<{ n: string }>(`SELECT count(*)::text AS n FROM ${sql}`, values)).rows[0]
      ?.n,
  );

const Id = z.object({ id: z.string() });
const Problem = z.object({ code: z.string().optional() });

const addTask = (who: Account, title: string, list = listId): Promise<Response> =>
  call(who.cookie, "POST", `/m/tasks/shared/task?list=${list}`, { title });
const patchTask = (who: Account, id: string, body: unknown, list = listId): Promise<Response> =>
  call(who.cookie, "PATCH", `/m/tasks/shared/task?list=${list}&id=${id}`, body);
const removeTask = (who: Account, id: string, list = listId): Promise<Response> =>
  call(who.cookie, "DELETE", `/m/tasks/shared/task?list=${list}&id=${id}`);

const offer = (who: Account, to: Account, level: "read" | "write", resource = listId) =>
  call(who.cookie, "POST", "/sharing/offers", {
    recipientId: to.userId,
    space: "tasks",
    kind: "list",
    resourceId: resource,
    level,
    assistant: false,
  });

async function grant(to: Account, level: "read" | "write", assistant = false): Promise<string> {
  const made = await offer(owner, to, level);
  expect(made.status).toBe(201);
  const id = Id.parse(await made.json()).id;
  expect((await call(to.cookie, "POST", `/sharing/${id}/accept`)).status).toBe(204);
  if (assistant) {
    await call(owner.cookie, "PUT", `/sharing/${id}/assistant`, { assistant: true });
  }
  return id;
}

const asConfirmed = (userId: string, name: string, input: unknown): Promise<unknown> =>
  openingShares(ASSISTANT_CONFIRMED, () => manager.callTool(name, input, context(userId)));
const asAssistant = (userId: string, name: string, input: unknown): Promise<unknown> =>
  openingShares(ASSISTANT_READS, () => manager.callTool(name, input, context(userId)));

const titlesOf = async (userId: string, list: string): Promise<string[]> =>
  (
    await api.admin.query<{ title: string }>(
      `SELECT title FROM "mod_tasks".task WHERE user_id = $1 AND list_id = $2 ORDER BY title`,
      [userId, list],
    )
  ).rows.map((row) => row.title);

beforeAll(async () => {
  api = await startApi();
  expect(
    await api.installModule(
      new URL("../../../modules/tasks/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  prisma = api.app.get(PRISMA);
  manager = api.app.get(ModuleManager, { strict: false });
  owner = await addUser(prisma, 720001n, EVERYTHING);
  editor = await addUser(prisma, 720002n, EVERYTHING);
  reader = await addUser(prisma, 720003n, EVERYTHING);
  stranger = await addUser(prisma, 720004n, EVERYTHING);
  await runAsSystem(() =>
    prisma.user.update({ where: { id: owner.userId }, data: { displayName: "Alex Owner" } }),
  );
  await runAsSystem(() =>
    prisma.user.update({ where: { id: editor.userId }, data: { displayName: "Bea Editor" } }),
  );
  const ctx = context(owner.userId);
  await manager.callTool("tasks.create", { title: `${MARK} milk`, list: "Groceries" }, ctx);
  await manager.callTool("tasks.create", { title: `${PRIVATE_MARK} diary`, list: "Private" }, ctx);
  await manager.callTool("tasks.create", { title: `${PRIVATE_MARK} loose` }, ctx);
  const lists = z
    .object({ lists: z.array(z.object({ id: z.string(), name: z.string() })) })
    .parse(await manager.callTool("tasks.lists", {}, ctx)).lists;
  listId = lists.find((item) => item.name === "Groceries")?.id ?? "";
  privateListId = lists.find((item) => item.name === "Private")?.id ?? "";
  const tasks = await api.admin.query<{ id: string; title: string }>(
    `SELECT id, title FROM "mod_tasks".task WHERE user_id = $1`,
    [owner.userId],
  );
  seedTaskId = tasks.rows.find((row) => row.title.includes("milk"))?.id ?? "";
  privateTaskId = tasks.rows.find((row) => row.title.includes("diary"))?.id ?? "";
  looseTaskId = tasks.rows.find((row) => row.title.includes("loose"))?.id ?? "";
  await manager.callTool(
    "tasks.create",
    { title: "own editor task", list: "Mine" },
    context(editor.userId),
  );
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

describe("the level is the owner's choice, and an offer shows nothing until accepted", () => {
  test("an offer to edit does not let the person write before they accept it", async () => {
    const made = await offer(owner, editor, "write");
    expect(made.status).toBe(201);
    editorGrant = Id.parse(await made.json()).id;
    expect((await addTask(editor, `${EDIT_MARK} early`)).status).toBe(404);
    expect(await count(`"mod_tasks".task WHERE title LIKE '%${EDIT_MARK}%'`)).toBe(0);
    expect((await call(editor.cookie, "POST", `/sharing/${editorGrant}/accept`)).status).toBe(204);
    readerGrant = await grant(reader, "read");
  });

  test("the recipient sees which level they got, and the owner can change it later", async () => {
    const lists = z
      .object({ lists: z.array(z.object({ id: z.string(), level: z.enum(["read", "write"]) })) })
      .parse(await (await call(editor.cookie, "GET", "/m/tasks/shared")).json());
    expect(lists.lists).toEqual([expect.objectContaining({ id: listId, level: "write" })]);
    const mine = z
      .object({ lists: z.array(z.object({ level: z.string() })) })
      .parse(await (await call(reader.cookie, "GET", "/m/tasks/shared")).json());
    expect(mine.lists[0]?.level).toBe("read");
  });

  test("only the owner changes the level; the editor, the reader and a stranger get a 404", async () => {
    for (const who of [editor, reader, stranger]) {
      expect(
        (await call(who.cookie, "PUT", `/sharing/${editorGrant}/level`, { level: "read" })).status,
      ).toBe(404);
      expect(
        (await call(who.cookie, "PUT", `/sharing/${editorGrant}/notify`, { notifyOwner: true }))
          .status,
      ).toBe(404);
    }
    expect(await count("share_grant WHERE id = $1 AND level = 'write'", [editorGrant])).toBe(1);
  });
});

describe("an editor works inside the list, on the owner's rows", () => {
  let added = "";

  test("adding a task puts a row of the owner into that list, never one of the editor", async () => {
    const made = await addTask(editor, `${EDIT_MARK} bread`);
    expect(made.status).toBe(201);
    const body = z
      .object({ id: z.string(), title: z.string() })
      .passthrough()
      .parse(await made.json());
    added = body.id;
    // what comes back is the fields of the list: nothing of the owner's plan, source or reminders
    expect(Object.keys(body).toSorted()).toEqual(
      ["done", "dueOn", "id", "items", "notes", "priority", "repeat", "title"].toSorted(),
    );
    expect(await titlesOf(owner.userId, listId)).toContain(`${EDIT_MARK} bread`);
    expect(
      await count(`"mod_tasks".task WHERE user_id = $1 AND title LIKE '%${EDIT_MARK}%'`, [
        editor.userId,
      ]),
    ).toBe(0);
    expect(await count(`"mod_tasks".task_list WHERE user_id = $1`, [editor.userId])).toBe(1);
  });

  test("the owner reads it as their own, and the editor's own screens do not show it", async () => {
    const own = await (await call(owner.cookie, "GET", "/m/tasks/tasks?view=open")).text();
    expect(own).toContain(`${EDIT_MARK} bread`);
    const theirs = await (await call(editor.cookie, "GET", "/m/tasks/tasks?view=open")).text();
    expect(theirs).not.toContain(EDIT_MARK);
    expect(theirs).not.toContain(MARK);
  });

  test("ticking, changing and reopening work, and a repeating task makes its next one in the same list", async () => {
    const done = await patchTask(editor, added, { done: true });
    expect(done.status).toBe(200);
    expect(await count(`"mod_tasks".task WHERE id = $1 AND done_at IS NOT NULL`, [added])).toBe(1);
    const changed = await patchTask(editor, added, {
      title: `${EDIT_MARK} bread and butter`,
      notes: "wholegrain",
      dueOn: "2026-12-24",
      priority: 2,
    });
    expect(changed.status).toBe(200);
    const row = await api.admin.query<{ title: string; user_id: string; due_on: string }>(
      `SELECT title, user_id, due_on::text FROM "mod_tasks".task WHERE id = $1`,
      [added],
    );
    expect(row.rows[0]).toMatchObject({
      title: `${EDIT_MARK} bread and butter`,
      user_id: owner.userId,
    });
    expect((await patchTask(editor, added, { done: false })).status).toBe(200);
    expect(await count(`"mod_tasks".task WHERE id = $1 AND done_at IS NULL`, [added])).toBe(1);
    // the owner's undo history of a due day is theirs and stays untouched by an editor
    expect(await count(`"mod_tasks".task_change`)).toBe(0);
  });

  test("a task of the list can be deleted, and then it is gone for the owner too", async () => {
    const extra = Id.parse(await (await addTask(editor, `${EDIT_MARK} gone soon`)).json()).id;
    expect((await removeTask(editor, extra)).status).toBe(200);
    expect(await count(`"mod_tasks".task WHERE id = $1`, [extra])).toBe(0);
    expect((await removeTask(editor, extra)).status).toBe(404);
  });

  test("both audit logs and the outbox say who did it, without the text of the task", async () => {
    const lines = await api.admin.query<{ user_id: string; action: string; details: unknown }>(
      `SELECT user_id, action, details FROM audit_log WHERE action LIKE 'module.tasks.tasks.shared_%' ORDER BY created_at`,
    );
    const ofOwner = lines.rows.filter((row) => row.user_id === owner.userId);
    const ofEditor = lines.rows.filter((row) => row.user_id === editor.userId);
    expect(ofOwner.length).toBeGreaterThan(3);
    expect(ofEditor.length).toBe(ofOwner.length);
    expect(JSON.stringify(ofOwner)).toContain("Bea Editor");
    expect(JSON.stringify(ofEditor)).toContain("Alex Owner");
    expect(JSON.stringify(lines.rows)).not.toContain(EDIT_MARK);
    const events = await api.admin.query<{
      user_id: string;
      actor_type: string;
      actor_id: string;
      payload: unknown;
    }>(
      `SELECT user_id, actor_type, actor_id, payload FROM outbox_event WHERE type = 'tasks.shared_changed'`,
    );
    expect(events.rows.length).toBeGreaterThan(3);
    expect(events.rows.every((row) => row.user_id === owner.userId)).toBe(true);
    expect(
      events.rows.every((row) => row.actor_type === "user" && row.actor_id === editor.userId),
    ).toBe(true);
    expect(JSON.stringify(events.rows)).not.toContain(EDIT_MARK);
  });

  test("nothing of it becomes the editor's timer, notice or file", async () => {
    expect(await count("scheduled_fire WHERE user_id = $1", [editor.userId])).toBe(0);
    expect(
      await count("notification WHERE user_id = $1 AND source LIKE 'mod:%'", [editor.userId]),
    ).toBe(0);
  });
});

describe("an editor cannot leave the list, change the sharing or touch what is not shared", () => {
  test("another list of the owner and a loose task answer 404 for every change, and stay as they were", async () => {
    expect((await addTask(editor, `${EDIT_MARK} sneaky`, privateListId)).status).toBe(404);
    for (const [task, list] of [
      [privateTaskId, privateListId],
      [privateTaskId, listId],
      [looseTaskId, listId],
      [looseTaskId, privateListId],
    ] as const) {
      expect((await patchTask(editor, task, { title: `${EDIT_MARK} taken` }, list)).status).toBe(
        404,
      );
      expect((await patchTask(editor, task, { done: true }, list)).status).toBe(404);
      expect((await removeTask(editor, task, list)).status).toBe(404);
    }
    expect(
      await count(`"mod_tasks".task WHERE title LIKE '%${EDIT_MARK}%' AND (id = $1 OR id = $2)`, [
        privateTaskId,
        looseTaskId,
      ]),
    ).toBe(0);
    expect(
      await count(`"mod_tasks".task WHERE id = ANY($1) AND done_at IS NULL`, [
        [privateTaskId, looseTaskId],
      ]),
    ).toBe(2);
  });

  test("the editor's own routes and tools cannot reach the owner's rows either", async () => {
    expect(
      (await call(editor.cookie, "PATCH", `/m/tasks/task?id=${seedTaskId}`, { title: "mine now" }))
        .status,
    ).toBe(404);
    expect((await call(editor.cookie, "DELETE", `/m/tasks/task?id=${seedTaskId}`)).status).toBe(
      404,
    );
    // a tool that names no shared target never gets a writing grant, even from a screen of the person
    await openingShares(PERSON_SHARES, () =>
      manager.callTool(
        "tasks.create",
        { title: "editor own via screen", list: "Groceries" },
        context(editor.userId),
      ),
    );
    expect(await titlesOf(owner.userId, listId)).not.toContain("editor own via screen");
    expect(
      await count(`"mod_tasks".task WHERE user_id = $1 AND title = $2`, [
        editor.userId,
        "editor own via screen",
      ]),
    ).toBe(1);
  });

  test("the editor cannot offer, change or take back any share of the list, and cannot rename or delete it", async () => {
    expect((await offer(editor, stranger, "write")).status).toBe(404);
    expect((await call(editor.cookie, "DELETE", `/sharing/${editorGrant}`)).status).toBe(404);
    expect(
      (await call(editor.cookie, "PUT", `/sharing/${readerGrant}/assistant`, { assistant: true }))
        .status,
    ).toBe(404);
    expect((await call(editor.cookie, "GET", "/sharing/given")).status).toBe(200);
    const given = await (await call(editor.cookie, "GET", "/sharing/given")).text();
    expect(given).not.toContain(editorGrant);
    expect(await count("share_grant WHERE owner_id = $1", [editor.userId])).toBe(0);
    expect(
      (await call(editor.cookie, "DELETE", `/m/tasks/lists?id=${listId}`)).status,
    ).toBeGreaterThanOrEqual(400);
    expect(
      await count(`"mod_tasks".task_list WHERE id = $1 AND name = 'Groceries'`, [listId]),
    ).toBe(1);
  });

  test("a read of the list shows no other list, other tasks or other owner data", async () => {
    const seen = await (
      await call(editor.cookie, "GET", `/m/tasks/shared/list?id=${listId}`)
    ).text();
    expect(seen).not.toContain(PRIVATE_MARK);
    expect(
      (await call(editor.cookie, "GET", `/m/tasks/shared/list?id=${privateListId}`)).status,
    ).toBe(404);
    const all = await (await call(editor.cookie, "GET", "/m/tasks/shared")).text();
    expect(all).not.toContain(PRIVATE_MARK);
    expect(all).not.toContain("Private");
  });

  test("a stranger changes nothing, by id or by guessing", async () => {
    expect((await addTask(stranger, `${EDIT_MARK} stranger`)).status).toBe(404);
    expect((await patchTask(stranger, seedTaskId, { done: true })).status).toBe(404);
    expect((await removeTask(stranger, seedTaskId)).status).toBe(404);
    expect(await count(`"mod_tasks".task WHERE id = $1`, [seedTaskId])).toBe(1);
  });
});

describe("a read grant never writes", () => {
  test("the routes refuse with SHARE_READ_ONLY and change nothing", async () => {
    const before = await titlesOf(owner.userId, listId);
    const added = await addTask(reader, `${EDIT_MARK} reader`);
    expect(added.status).toBe(403);
    expect(Problem.parse(await added.json()).code).toBe("SHARE_READ_ONLY");
    expect((await patchTask(reader, seedTaskId, { done: true })).status).toBe(403);
    expect((await removeTask(reader, seedTaskId)).status).toBe(403);
    expect(await titlesOf(owner.userId, listId)).toEqual(before);
    expect(await count(`"mod_tasks".task WHERE id = $1 AND done_at IS NULL`, [seedTaskId])).toBe(1);
  });

  test("the tools refuse it too, confirmed or not, and the card says why before it is made", async () => {
    await runAsSystem(() =>
      prisma.shareGrant.update({ where: { id: readerGrant }, data: { assistant: true } }),
    );
    for (const run of [asConfirmed, asAssistant]) {
      await expect(
        run(reader.userId, "tasks.shared_add", { listId, title: `${EDIT_MARK} t` }),
      ).rejects.toThrow();
      await expect(
        run(reader.userId, "tasks.shared_update", { listId, id: seedTaskId, done: true }),
      ).rejects.toThrow();
      await expect(
        run(reader.userId, "tasks.shared_remove", { listId, id: seedTaskId }),
      ).rejects.toThrow();
    }
    await expect(
      openingShares(ASSISTANT_READS, () =>
        manager.previewTool("tasks.shared_add", { listId, title: "x" }, context(reader.userId)),
      ),
    ).rejects.toThrow();
    expect(await count(`"mod_tasks".task WHERE title LIKE '%${EDIT_MARK} t%'`)).toBe(0);
  });

  test("lowering an editor to a reader stops their next write, and raising brings it back", async () => {
    expect(
      (await call(owner.cookie, "PUT", `/sharing/${editorGrant}/level`, { level: "read" })).status,
    ).toBe(204);
    expect((await addTask(editor, `${EDIT_MARK} lowered`)).status).toBe(403);
    expect(await count(`"mod_tasks".task WHERE title LIKE '%lowered%'`)).toBe(0);
    const told = await api.admin.query<{ title: string }>(
      "SELECT title FROM notification WHERE user_id = $1 AND source = 'core' ORDER BY created_at DESC LIMIT 1",
      [editor.userId],
    );
    expect(told.rows[0]?.title).toContain("Alex Owner");
    expect(
      (await call(owner.cookie, "PUT", `/sharing/${editorGrant}/level`, { level: "write" })).status,
    ).toBe(204);
    expect((await addTask(editor, `${EDIT_MARK} raised`)).status).toBe(201);
    const steps = await api.admin.query<{ user_id: string }>(
      "SELECT user_id FROM audit_log WHERE action = 'share.level'",
    );
    expect(steps.rows.map((row) => row.user_id).toSorted()).toEqual(
      [owner.userId, owner.userId, editor.userId, editor.userId].toSorted(),
    );
  });
});

describe("the assistant of an editor writes only through a confirmed card", () => {
  test("it cannot write while the owner keeps it out, and an unconfirmed call is a read", async () => {
    await expect(
      asConfirmed(editor.userId, "tasks.shared_add", { listId, title: `${EDIT_MARK} ai` }),
    ).rejects.toThrow();
    await call(owner.cookie, "PUT", `/sharing/${editorGrant}/assistant`, { assistant: true });
    await expect(
      asAssistant(editor.userId, "tasks.shared_add", { listId, title: `${EDIT_MARK} ai` }),
    ).rejects.toThrow();
    expect(await count(`"mod_tasks".task WHERE title = $1`, [`${EDIT_MARK} ai`])).toBe(0);
  });

  test("a confirmed card writes the owner's row, and the card names the owner", async () => {
    const preview = await openingShares(ASSISTANT_READS, () =>
      manager.previewTool(
        "tasks.shared_add",
        { listId, title: `${EDIT_MARK} ai` },
        context(editor.userId),
      ),
    );
    expect(JSON.stringify(preview)).toContain("Alex Owner");
    expect(JSON.stringify(preview)).toContain("Groceries");
    await asConfirmed(editor.userId, "tasks.shared_add", { listId, title: `${EDIT_MARK} ai` });
    expect(await titlesOf(owner.userId, listId)).toContain(`${EDIT_MARK} ai`);
    const carded = await api.admin.query<{ n: string }>(
      `SELECT count(*)::text AS n FROM audit_log WHERE user_id = $1 AND action = 'module.tasks.tasks.shared_add'`,
      [owner.userId],
    );
    expect(Number(carded.rows[0]?.n)).toBeGreaterThan(1);
  });

  test("a tool of the assistant that is not marked for shared writes gets no writing grant", async () => {
    const before = await titlesOf(owner.userId, listId);
    await openingShares(ASSISTANT_CONFIRMED, () =>
      manager.callTool(
        "tasks.create",
        { title: "editor wrong tool", list: "Groceries" },
        context(editor.userId),
      ),
    );
    expect(await titlesOf(owner.userId, listId)).toEqual(before);
  });

  test("the owner's reads count as outside content while an editor can write, and not after", async () => {
    const seen = { opened: false };
    await openingShares({ ...ASSISTANT_READS, seen }, () =>
      manager.callTool("tasks.search", { query: MARK }, context(owner.userId)),
    );
    expect(seen.opened).toBe(true);
    const calm = { opened: false };
    await openingShares({ ...ASSISTANT_READS, seen: calm }, () =>
      manager.callTool("tasks.search", {}, context(stranger.userId)),
    );
    expect(calm.opened).toBe(false);
  });
});

describe("tokens of the API get nothing of it", () => {
  test("a token with the right of the module cannot write into a shared list, by the routes or by a card", async () => {
    const secret = `mo_${crypto.randomUUID()}`;
    await runAsSystem(() =>
      prisma.apiToken.create({
        data: {
          userId: editor.userId,
          name: "script",
          prefix: secret.slice(0, 8),
          tokenHash: hashToken(secret),
          permissions: { modules: "write" },
        },
      }),
    );
    const before = await titlesOf(owner.userId, listId);
    const bearer = (method: string, path: string, body?: unknown) =>
      fetch(`${api.base}/api${path}`, {
        method,
        headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
    expect(
      (await bearer("POST", `/m/tasks/shared/task?list=${listId}`, { title: `${EDIT_MARK} token` }))
        .status,
    ).toBe(404);
    expect(
      (
        await bearer("PATCH", `/m/tasks/shared/task?list=${listId}&id=${seedTaskId}`, {
          done: true,
        })
      ).status,
    ).toBe(404);
    expect(
      (await bearer("DELETE", `/m/tasks/shared/task?list=${listId}&id=${seedTaskId}`)).status,
    ).toBe(404);
    expect((await bearer("PUT", `/sharing/${editorGrant}/level`, { level: "read" })).status).toBe(
      403,
    );
    expect(await titlesOf(owner.userId, listId)).toEqual(before);
  });
});

describe("what the owner is told", () => {
  test("changes are silent until the owner asks, then one notice an hour counts them", async () => {
    const notices = () =>
      count("notification WHERE user_id = $1 AND dedupe_key LIKE 'share-changed:%'", [
        owner.userId,
      ]);
    await addTask(editor, `${EDIT_MARK} quiet`);
    expect(await notices()).toBe(0);
    expect(
      (await call(owner.cookie, "PUT", `/sharing/${editorGrant}/notify`, { notifyOwner: true }))
        .status,
    ).toBe(204);
    for (const word of ["one", "two", "three"]) {
      expect((await addTask(editor, `${EDIT_MARK} ${word}`)).status).toBe(201);
    }
    expect(await notices()).toBe(1);
    const row = await api.admin.query<{ title: string; ref: { count: number } }>(
      "SELECT title, ref FROM notification WHERE user_id = $1 AND dedupe_key LIKE 'share-changed:%'",
      [owner.userId],
    );
    expect(row.rows[0]?.title).toContain("Bea Editor");
    expect(row.rows[0]?.ref.count).toBe(3);
    expect(JSON.stringify(row.rows)).not.toContain(EDIT_MARK);
    await call(owner.cookie, "PUT", `/sharing/${editorGrant}/notify`, { notifyOwner: false });
  });
});

describe("export and the owner's own timers stay the owner's", () => {
  test("the export of the owner holds what the editor wrote, the export of the editor holds nothing of the list", async () => {
    const own = JSON.stringify(
      await manager.collectExports({ userId: owner.userId, locale: "ru", timeZone: "UTC" }),
    );
    expect(own).toContain(EDIT_MARK);
    const theirs = JSON.stringify(
      await openingShares(PERSON_SHARES, () =>
        manager.collectExports({ userId: editor.userId, locale: "ru", timeZone: "UTC" }),
      ),
    );
    expect(theirs).not.toContain(EDIT_MARK);
    expect(theirs).not.toContain(MARK);
  });
});

describe("revoking, blocking and pausing stop the next write", () => {
  test("blocking the owner pauses writes at once, and unblocking brings them back", async () => {
    await api.admin.query(`UPDATE "user" SET blocked_at = now() WHERE id = $1`, [owner.userId]);
    expect((await addTask(editor, `${EDIT_MARK} blocked`)).status).toBe(404);
    await expect(
      asConfirmed(editor.userId, "tasks.shared_add", { listId, title: `${EDIT_MARK} blocked` }),
    ).rejects.toThrow();
    await api.admin.query(`UPDATE "user" SET blocked_at = NULL WHERE id = $1`, [owner.userId]);
    await api.admin.query(`UPDATE "user" SET blocked_at = now() WHERE id = $1`, [editor.userId]);
    expect((await addTask(editor, `${EDIT_MARK} blocked`)).status).toBeGreaterThanOrEqual(400);
    await api.admin.query(`UPDATE "user" SET blocked_at = NULL WHERE id = $1`, [editor.userId]);
    expect(await count(`"mod_tasks".task WHERE title LIKE '%blocked%'`)).toBe(0);
    expect((await addTask(editor, `${EDIT_MARK} unblocked`)).status).toBe(201);
  });

  test("an owner who loses the right to share, or a package switched off for the editor, pauses writes", async () => {
    const rights = { ...EVERYTHING, sharing: false };
    await runAsSystem(() =>
      prisma.accountRights.update({ where: { userId: owner.userId }, data: { rights } }),
    );
    expect((await addTask(editor, `${EDIT_MARK} no right`)).status).toBe(404);
    await runAsSystem(() =>
      prisma.accountRights.update({
        where: { userId: owner.userId },
        data: { rights: EVERYTHING },
      }),
    );
    await call(editor.cookie, "PUT", "/modules/mine/tasks", { on: false });
    expect((await addTask(editor, `${EDIT_MARK} off`)).status).toBeGreaterThanOrEqual(400);
    await call(editor.cookie, "PUT", "/modules/mine/tasks", { on: true });
    expect(
      await count(
        `"mod_tasks".task WHERE title LIKE '%no right%' OR title LIKE '%${EDIT_MARK} off%'`,
      ),
    ).toBe(0);
    expect((await addTask(editor, `${EDIT_MARK} back`)).status).toBe(201);
  });

  test("a revoke in the middle of many writes holds from the next statement, with nothing written after it", async () => {
    const racer = await addUser(prisma, 720005n, EVERYTHING);
    const racing = await grant(racer, "write");
    const fire = (index: number) => addTask(racer, `${EDIT_MARK} race ${index}`);
    const inFlight = Array.from({ length: 24 }, (_, index) => fire(index));
    const revoked = await call(owner.cookie, "DELETE", `/sharing/${racing}`);
    const settled = await Promise.all(inFlight);
    expect(revoked.status).toBe(204);
    const written = await count(`"mod_tasks".task WHERE title LIKE '%${EDIT_MARK} race%'`);
    // each answer is either a task that was written before the revoke or a refusal, never an error of the server
    expect(settled.every((reply) => reply.status === 201 || reply.status === 404)).toBe(true);
    expect(settled.filter((reply) => reply.status === 201).length).toBe(written);
    const after = await Promise.all(Array.from({ length: 16 }, (_, index) => fire(100 + index)));
    expect(after.every((reply) => reply.status === 404)).toBe(true);
    expect(await count(`"mod_tasks".task WHERE title LIKE '%${EDIT_MARK} race%'`)).toBe(written);
    expect((await patchTask(racer, seedTaskId, { done: true })).status).toBe(404);
    expect((await removeTask(racer, seedTaskId)).status).toBe(404);
  });

  test("a revoke between the open and the statement is a refusal, not a task of the editor", async () => {
    const racer = await addUser(prisma, 720006n, EVERYTHING);
    const racing = await grant(racer, "write", true);
    const before = await count(`"mod_tasks".task WHERE user_id = $1`, [racer.userId]);
    const outcomes = await Promise.allSettled([
      ...Array.from({ length: 12 }, (_, index) =>
        asConfirmed(racer.userId, "tasks.shared_add", {
          listId,
          title: `${EDIT_MARK} card race ${index}`,
        }),
      ),
      call(owner.cookie, "DELETE", `/sharing/${racing}`),
    ]);
    expect(outcomes.at(-1)?.status).toBe("fulfilled");
    expect(await count(`"mod_tasks".task WHERE user_id = $1`, [racer.userId])).toBe(before);
    await expect(
      asConfirmed(racer.userId, "tasks.shared_add", { listId, title: `${EDIT_MARK} card late` }),
    ).rejects.toThrow();
  });
});

describe("writes into one grant are counted, so one editor cannot flood the owner", () => {
  test("past 120 writes a minute the next one is refused with the rate error", async () => {
    const flooder = await addUser(prisma, 720007n, EVERYTHING);
    await grant(flooder, "write", true);
    const outcomes: boolean[] = [];
    for (let index = 0; index < 124; index += 1) {
      outcomes.push(
        await asConfirmed(flooder.userId, "tasks.shared_add", {
          listId,
          title: `${EDIT_MARK} flood ${index}`,
        }).then(
          () => true,
          () => false,
        ),
      );
    }
    expect(outcomes.filter(Boolean).length).toBe(120);
    expect(outcomes.slice(120).every((ok) => !ok)).toBe(true);
    expect(await count(`"mod_tasks".task WHERE title LIKE '%${EDIT_MARK} flood%'`)).toBe(120);
  });
});
