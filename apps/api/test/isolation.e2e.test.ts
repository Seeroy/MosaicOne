import { afterAll, beforeAll, describe, expect, setDefaultTimeout, spyOn, test } from "bun:test";
import { type Database, PRISMA, runAsSystem, runAsUser } from "@mosaic/core";
import { Extensions } from "@mosaic/extensions";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { TelegramDeliveryService } from "../src/telegram/delivery.service.ts";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { type ApiHarness, OWNER_TELEGRAM_ID, postUpdate, signIn, startApi } from "./harness.ts";
import { ADMIN_ONLY, APART, NAMES_ACCOUNTS, OWN_WRITES, PUBLIC } from "./isolation/coverage.ts";
import { type Operation, operations, sample } from "./isolation/contract.ts";
import { outsideContract } from "./isolation/routes.ts";
import { addUser, EVERYTHING, rowsOf, SECRET, seedOwner, type Seeded } from "./isolation/seed.ts";

// two accounts on one hub: whatever the second one asks for, nothing of the first comes back or changes (ADR-0074)

setDefaultTimeout(120_000);

const B_TELEGRAM_ID = 515151n;
const WEBHOOK = webhookSecret(Buffer.alloc(32).toString("base64"));

let api: ApiHarness;
let prisma: Database;
let manager: ModuleManager;
let owner = "";
let a: Seeded;
let b: { userId: string; cookie: string };
let before: Record<string, string> = {};

const request = (cookie: string, method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
    redirect: "manual",
  });

const asB = async (method: string, path: string, body?: unknown) => {
  await api.resetLimits();
  const response = await request(b.cookie, method, path, body);
  return { status: response.status, text: await response.text() };
};

const leaks = (text: string): boolean =>
  text.includes(SECRET) || a.ids.some((id) => text.includes(id));

beforeAll(async () => {
  api = await startApi({ worker: true, telegramSweepMs: 600_000 });
  owner = await signIn(api);
  prisma = api.app.get(PRISMA);
  expect(
    await api.installModule(
      new URL("../../../modules/notes/", import.meta.url).pathname,
      "isolated",
    ),
  ).toBe("active");
  expect(
    await api.installModule(
      new URL("../../../modules/tasks/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  expect(
    await api.installModule(
      new URL("./fixtures/draft-module/", import.meta.url).pathname,
      "trusted",
    ),
  ).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  a = await seedOwner(api, prisma, manager, (method, path, body) =>
    request(owner, method, path, body),
  );
  // the sweep asks everything, and the registry of MCP servers is a site on the internet
  spyOn(api.app.get(Extensions, { strict: false }).registry, "search").mockResolvedValue({
    servers: [],
    nextCursor: null,
  });
  b = await addUser(prisma, B_TELEGRAM_ID, EVERYTHING);
  // what the seeding set off settles before the picture of the first account is taken
  await Bun.sleep(1500);
  before = await rowsOf(api.admin, a.userId);
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const url = (operation: Operation, ids: Record<string, string> = {}): string => {
  const path = operation.path.replaceAll(/\{(\w+)\}/g, (_, name: string) =>
    encodeURIComponent(ids[name] ?? "x"),
  );
  const query = new URLSearchParams({ ...operation.query, ...a.queries[operation.id] });
  return query.size > 0 ? `${path}?${query}` : path;
};

const bodyOf = (operation: Operation): unknown =>
  a.bodies[operation.id] ?? (operation.body ? sample(operation.body) : undefined);

describe("every route of the contract", () => {
  const all = operations();
  const guarded = all.filter((operation) => !PUBLIC.has(operation.id));

  test("the lists of this test name only operations that exist", () => {
    const known = new Set(all.map((operation) => operation.id));
    const listed = [...PUBLIC, ...ADMIN_ONLY, ...OWN_WRITES, ...Object.keys(a.bodies)];
    expect(listed.filter((id) => !known.has(id))).toEqual([]);
  });

  test("asks for a session unless it is listed as public", async () => {
    const open: string[] = [];
    for (const operation of guarded) {
      const response = await request("", operation.method, url(operation), bodyOf(operation));
      if (response.status !== 401) open.push(`${operation.id} ${response.status}`);
    }
    expect(open).toEqual([]);
  });

  test("that changes the installation refuses another account", async () => {
    const wrong: string[] = [];
    for (const operation of guarded.filter((item) => ADMIN_ONLY.has(item.id))) {
      const reply = await asB(operation.method, url(operation), bodyOf(operation));
      if (reply.status !== 403 || !reply.text.includes("ADMIN_REQUIRED"))
        wrong.push(`${operation.id} ${reply.status}`);
    }
    expect(wrong).toEqual([]);
  });

  test("that names a record of another account does not find it", async () => {
    const wrong: string[] = [];
    for (const operation of guarded) {
      if (ADMIN_ONLY.has(operation.id) || !operation.path.includes("{")) continue;
      const ids = a.targets(operation.path);
      if (!ids) {
        wrong.push(
          `${operation.id}: no record of the first account is seeded for ${operation.path}`,
        );
        continue;
      }
      const reply = await asB(operation.method, url(operation, ids), bodyOf(operation));
      const expected = a.answers[operation.id] ?? [404];
      if (!expected.includes(reply.status) || reply.text.includes(SECRET))
        wrong.push(`${operation.id} ${reply.status} ${reply.text.slice(0, 200)}`);
    }
    expect(wrong).toEqual([]);
  });

  test("that reads without naming a record shows nothing of another account", async () => {
    const wrong: string[] = [];
    for (const operation of guarded) {
      if (ADMIN_ONLY.has(operation.id) || operation.path.includes("{")) continue;
      if (operation.method !== "GET") continue;
      const reply = await asB("GET", url(operation));
      // an answer echoes the ids it was asked about
      const asked = Object.values(a.queries[operation.id] ?? {});
      // the journal of the second account records what it tried, with the ids it sent itself
      const seen =
        operation.id === "listAudit"
          ? []
          : a.ids.filter(
              (id) =>
                !asked.includes(id) &&
                !(NAMES_ACCOUNTS.has(operation.id) && id === a.userId) &&
                reply.text.includes(id),
            );
      if (reply.status >= 500 || reply.text.includes(SECRET) || seen.length > 0)
        wrong.push(`${operation.id} ${reply.status} ${seen.join(" ")} ${reply.text.slice(0, 200)}`);
    }
    expect(wrong).toEqual([]);
  });

  test("that writes only the caller's own shows nothing of another account", async () => {
    const wrong: string[] = [];
    for (const operation of guarded) {
      if (!OWN_WRITES.has(operation.id) || APART.has(operation.id)) continue;
      const reply = await asB(operation.method, url(operation), bodyOf(operation));
      if (reply.status >= 500 || reply.text.includes(SECRET))
        wrong.push(`${operation.id} ${reply.status} ${reply.text.slice(0, 200)}`);
    }
    expect(wrong).toEqual([]);
  });

  test("that writes without naming a record in its path is known here", async () => {
    const unknown = guarded
      .filter((item) => item.method !== "GET" && !item.path.includes("{"))
      .filter((item) => !ADMIN_ONLY.has(item.id) && !OWN_WRITES.has(item.id))
      .filter((item) => a.borrowed[item.id] === undefined)
      .map((item) => item.id);
    expect(unknown).toEqual([]);
  });

  test("that is handed a record of another account in its body refuses it", async () => {
    const wrong: string[] = [];
    for (const operation of guarded) {
      const body = a.borrowed[operation.id];
      if (body === undefined) continue;
      const reply = await asB(operation.method, url(operation), body);
      if (reply.status < 400 || reply.status >= 500 || reply.text.includes(SECRET))
        wrong.push(`${operation.id} ${reply.status} ${reply.text.slice(0, 200)}`);
    }
    expect(wrong).toEqual([]);
  });

  test("outside the contract is listed here too", async () => {
    expect(await outsideContract()).toEqual([
      "ALL m/:slug/*path",
      "SSE module-ui/changes",
      "SSE runs/:id/stream",
    ]);
  });
});

const context = (userId: string) => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });

describe("tools, module routes, search and streams", () => {
  test("a tool of an isolated module sees the rows of its caller only", async () => {
    const mine = JSON.stringify(await manager.callTool("notes.search", {}, context(a.userId)));
    expect(mine).toContain(SECRET);
    const theirs = JSON.stringify(await manager.callTool("notes.search", {}, context(b.userId)));
    expect(theirs).not.toContain(SECRET);
    const named = await manager
      .callTool("notes.get", { id: a.noteId }, context(b.userId))
      .catch((error: unknown) => String(error));
    expect(JSON.stringify(named)).not.toContain(SECRET);
  });

  test("the routes of a module answer another account as if the record never was", async () => {
    for (const [method, path, body] of [
      ["GET", `/api/m/notes/note?id=${a.noteId}`, undefined],
      ["PATCH", `/api/m/notes/note?id=${a.noteId}`, { title: "taken" }],
      ["DELETE", `/api/m/notes/note?id=${a.noteId}`, undefined],
      ["GET", `/api/m/notes/shared/note?id=${a.noteId}`, undefined],
      ["PATCH", `/api/m/notes/shared/note?id=${a.noteId}`, { title: "taken" }],
    ] as const) {
      const reply = await asB(method, path, body);
      expect([method, reply.status]).toEqual([method, 404]);
    }
    const list = await asB("GET", "/api/m/notes/notes");
    expect(list.status).toBe(200);
    expect(leaks(list.text)).toBe(false);
  });

  test("the journal of another account names the first only where it was asked about", async () => {
    const journal = await asB("GET", "/api/audit?limit=100");
    expect(journal.status).toBe(200);
    expect(journal.text).not.toContain(SECRET);
    expect(journal.text).not.toContain(a.userId);
  });

  test("the search of the hub finds nothing of another account", async () => {
    const found = await asB("GET", "/api/search?q=Quokka");
    expect(found.status).toBe(200);
    expect(leaks(found.text)).toBe(false);
  });

  test("the stream of changes of module screens stays silent about others", async () => {
    const abort = new AbortController();
    const stream = await fetch(`${api.base}/api/module-ui/changes`, {
      headers: { cookie: b.cookie },
      signal: abort.signal,
    });
    expect(stream.status).toBe(200);
    let heard = "";
    const listening = (async () => {
      const decoder = new TextDecoder();
      for await (const chunk of stream.body ?? []) heard += decoder.decode(chunk);
    })().catch(() => undefined);
    await manager.callTool("notes.create", { title: `${SECRET} later` }, context(a.userId));
    await Bun.sleep(1500);
    abort.abort();
    await listening;
    expect(heard).not.toContain("notes");
    await Bun.sleep(500);
    before = await rowsOf(api.admin, a.userId);
  });

  test("a run of another account cannot be listened to", async () => {
    expect((await asB("GET", `/api/runs/${a.runId}/stream`)).status).toBe(404);
  });
});

describe("the bot", () => {
  let updateId = 9000;
  const press = (from: bigint, data: string) =>
    postUpdate(api, WEBHOOK, {
      update_id: (updateId += 1),
      callback_query: {
        id: `cb${updateId}`,
        chat_instance: "ci",
        from: { id: Number(from), is_bot: false, first_name: "Alex" },
        data,
        message: { message_id: 7, date: 0, chat: { id: Number(from), type: "private" } },
      },
    });

  test("a button of another account's card does nothing in other hands", async () => {
    const draft = z
      .object({ id: z.string() })
      .parse(
        await manager.callTool(
          "draftbox.propose",
          { text: `${SECRET} card` },
          { userId: a.userId, locale: "ru", timeZone: "Europe/Moscow" },
        ),
      );
    await api.app.get(TelegramDeliveryService, { strict: false }).deliver();
    const data = api.telegram
      .messages()
      .flatMap((call) => JSON.stringify(call.payload).match(/md:y:[^"\\]+/g) ?? [])
      .find((item) => item.includes(draft.id));
    if (!data) throw new Error("the card of the first account was not sent");
    api.telegram.clear();
    await press(B_TELEGRAM_ID, data);
    const status = await api.admin.query("SELECT status FROM module_draft WHERE id = $1", [
      draft.id,
    ]);
    expect(status.rows).toEqual([{ status: "pending" }]);
    expect(JSON.stringify(api.telegram.calls)).not.toContain(SECRET);
    await press(OWNER_TELEGRAM_ID, data);
    const saved = await api.admin.query("SELECT status FROM module_draft WHERE id = $1", [
      draft.id,
    ]);
    expect(saved.rows).toEqual([{ status: "saved" }]);
    await Bun.sleep(500);
    before = await rowsOf(api.admin, a.userId);
  });
});

describe("what stays the administrator's", () => {
  test("another account sees and saves only its own settings of a module", async () => {
    const path = "/api/modules/packages/draftbox/settings";
    const save = (cookie: string, values: Record<string, string>) =>
      request(cookie, "PUT", path, { values });
    expect((await save(owner, { shared: `${SECRET} shared`, own: `${SECRET} own` })).status).toBe(
      200,
    );
    const seen = await asB("GET", path);
    expect(seen.text).not.toContain(SECRET);
    expect(seen.text).not.toContain("shared");
    expect((await save(b.cookie, { shared: "taken" })).status).toBe(400);
    expect((await save(b.cookie, { own: "mine" })).status).toBe(200);
    const kept = await (await request(owner, "GET", path)).text();
    expect(kept).toContain(`${SECRET} shared`);
    expect(kept).toContain(`${SECRET} own`);
    expect(kept).not.toContain("mine");
    before = await rowsOf(api.admin, a.userId);
  });

  test("nothing that runs on this machine is offered to another account's agent", async () => {
    const extensions = api.app.get(Extensions, { strict: false });
    const offered = (userId: string) =>
      runAsUser(userId, { type: "system" }, async () =>
        (await extensions.forRun()).tools.list().map((tool) => tool.name),
      );
    expect(await offered(a.userId)).toContain("extensions_install");
    expect(await offered(b.userId)).toEqual([]);
  });

  test("a private address of the installation's network is not another account's to open", async () => {
    const reply = await asB("POST", "/api/ai/providers", {
      kind: "custom",
      name: "inside",
      baseUrl: "http://127.0.0.1:9/v1",
      apiKey: "k",
      allowPrivateAddress: true,
    });
    expect([reply.status, reply.text.includes("ADMIN_REQUIRED")]).toEqual([403, true]);
  });

  test("an error of another account reaches the administrator without its words", async () => {
    await runAsSystem(() =>
      prisma.appLog.create({
        data: {
          level: "error",
          process: "worker",
          userId: b.userId,
          message: "words of the second account",
          stack: "its stack",
        },
      }),
    );
    const journal = await (await request(owner, "GET", "/api/logs/errors?level=error")).text();
    expect(journal).not.toContain("words of the second account");
    expect(journal).not.toContain("its stack");
    expect(journal).toContain('"hidden":true');
    const searched = await (
      await request(owner, "GET", "/api/logs/errors?q=second%20account")
    ).text();
    expect(searched).toContain('"entries":[]');
  });
});

describe("what another account may do with its own", () => {
  test("clearing all its data leaves the first account and the installation alone", async () => {
    await runAsSystem(() =>
      prisma.moduleSecret.create({ data: { moduleSlug: "notes", name: "shared", sealed: "x" } }),
    );
    const reply = await asB("POST", "/api/data/delete", { scope: "all", confirm: a.confirmWord });
    expect(reply.status).toBeLessThan(300);
    expect(await runAsSystem(() => prisma.moduleSecret.count())).toBe(1);
  });

  test("after all of the above the rows of the first account are as they were", async () => {
    expect(await rowsOf(api.admin, a.userId)).toEqual(before);
  });
});
