import { mkdir, readdir, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type Database, PRISMA } from "@mosaic/core";
import { z } from "zod";
import { signInitData } from "@mosaic/telegram";
import { type ApiHarness, BOT_TOKEN, signIn, startApi, until } from "./harness.ts";
import { StreamSlots } from "../src/http/stream-slots.ts";
import { addUser } from "./isolation/seed.ts";

let api: ApiHarness;
let owner = "";
let second = "";
let secondId = "";
let ownerId = "";

beforeAll(async () => {
  api = await startApi();
  owner = await signIn(api);
  const added = await addUser(api.app.get<Database>(PRISMA), 700001n);
  second = added.cookie;
  secondId = added.userId;
  ownerId = z
    .object({ id: z.string() })
    .parse((await api.admin.query(`SELECT id FROM "user" WHERE telegram_id = 424242`)).rows[0]).id;
});

afterAll(async () => {
  await api.stop();
});

const PATH = "/api/module-ui/changes";

/** A plain socket, since aborting a fetch does not promise that its connection is closed */
const open = (cookie: string): Promise<{ status: number; close: () => void }> => {
  const { hostname, port, host } = new URL(api.base);
  return new Promise((resolve, reject) => {
    // a URL keeps the brackets of an IPv6 address, a socket does not take them
    const socket = connect(Number(port), hostname.replace(/^\[|\]$/g, ""), () => {
      socket.write(`GET ${PATH} HTTP/1.1\r\nHost: ${host}\r\nCookie: ${cookie}\r\n\r\n`);
    });
    socket.once("error", reject);
    socket.once("data", (chunk) => {
      const status = Number(chunk.toString().split(" ")[1]);
      resolve({ status, close: () => socket.destroy() });
    });
  });
};

describe("open live streams", () => {
  test("an account holds a few, the next is refused and a closed one frees its place", async () => {
    const slots = api.app.get(StreamSlots);
    const held: Array<() => void> = [];
    for (let index = 0; index < 8; index += 1) {
      const stream = await open(owner);
      expect(stream.status).toBe(200);
      held.push(stream.close);
    }
    await until(() => slots.openOf(ownerId) === 8, "eight open streams");
    const refused = await fetch(`${api.base}${PATH}`, { headers: { cookie: owner } });
    expect(refused.status).toBe(429);
    expect(z.object({ code: z.string() }).parse(await refused.json()).code).toBe(
      "STREAM_LIMIT_REACHED",
    );

    // another account is not affected by the first
    const other = await open(second);
    expect(other.status).toBe(200);
    expect(slots.openOf(secondId)).toBe(1);

    held[0]?.();
    await until(() => slots.openOf(ownerId) === 7, "a freed place");
    const again = await open(owner);
    expect(again.status).toBe(200);
    for (const close of [...held, again.close, other.close]) close();
    await until(() => slots.openOf(ownerId) === 0 && slots.openOf(secondId) === 0, "all released");
  });
});

const post = (path: string, megabytes: number, cookie = ""): Promise<Response> =>
  fetch(`${api.base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie && { cookie }) },
    body: JSON.stringify({ filler: "x".repeat(megabytes * 1024 * 1024) }),
  });

describe("size of a JSON body", () => {
  test("a public route and the Telegram webhook refuse two megabytes before anything is read", async () => {
    for (const path of [
      "/api/auth/challenges",
      "/api/telegram/webhook",
      "/api/auth/telegram-app",
    ]) {
      expect([path, (await post(path, 2)).status]).toEqual([path, 413]);
    }
  });

  test("an ordinary route of a signed-in account refuses it too", async () => {
    expect((await post("/api/projects", 2, owner)).status).toBe(413);
  });

  test("the routes that take uploads still accept what they document", async () => {
    // refused for its content, not for its size
    const artifact = await post("/api/artifacts", 3, owner);
    expect(artifact.status).not.toBe(413);
    const attachment = await post("/api/attachments", 3, owner);
    expect(attachment.status).not.toBe(413);
    const module = await post("/api/m/notes/anything", 3, owner);
    expect(module.status).not.toBe(413);
    expect((await post("/api/m/notes/anything", 7, owner)).status).toBe(413);
  });
});

const stamp = (secondsAgo: number): string => String(Math.floor(Date.now() / 1000) - secondsAgo);
const enter = (initData: string): Promise<Response> =>
  fetch(`${api.base}/api/auth/telegram-app`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData }),
  });

const initDataOf = (secondsAgo: number): string =>
  signInitData(
    { auth_date: stamp(secondsAgo), user: JSON.stringify({ id: 424242, first_name: "Alex" }) },
    BOT_TOKEN,
  );

describe("Mini App initData", () => {
  test("stays fresh for two hours only", async () => {
    await api.resetLimits();
    expect((await enter(initDataOf(3 * 3600))).status).toBe(401);
    expect((await enter(initDataOf(3600))).status).toBe(204);
  });

  test("opens one session, a replay of the same string is a stranger", async () => {
    await api.resetLimits();
    const initData = initDataOf(5);
    expect((await enter(initData)).status).toBe(204);
    const replay = await enter(initData);
    expect(replay.status).toBe(401);
    expect(await replay.json()).toMatchObject({ code: "UNAUTHENTICATED" });
  });

  test("an address that keeps knocking is slowed down", async () => {
    await api.resetLimits();
    let last = 0;
    for (let index = 0; index < 61; index += 1) last = (await enter("auth_date=1&hash=x")).status;
    expect(last).toBe(429);
    await api.resetLimits();
  });
});

/** the request line exactly as written, a client library would tidy a `..` away */
async function rawGet(path: string, cookie: string): Promise<{ status: number; text: string }> {
  const url = new URL(api.base);
  const socket = await Bun.connect({
    hostname: url.hostname,
    port: Number(url.port),
    socket: {
      data(_socket, chunk) {
        received += decoder.decode(chunk, { stream: true });
      },
    },
  });
  const decoder = new TextDecoder();
  let received = "";
  socket.write(
    `GET ${path} HTTP/1.1\r\nHost: ${url.host}\r\nCookie: ${cookie}\r\nConnection: close\r\n\r\n`,
  );
  for (let attempt = 0; attempt < 100 && !received.includes("\r\n\r\n"); attempt += 1)
    await Bun.sleep(20);
  await Bun.sleep(100);
  socket.end();
  return { status: Number(/^HTTP\/1\.1 (\d+)/.exec(received)?.[1]), text: received };
}

describe("files of a module package", () => {
  const SOURCE = "SOURCE-OF-THE-BACKEND";

  test("assets come from the assets folder only, however the path climbs out", async () => {
    expect(
      await api.installModule(
        new URL("../../../modules/notes/", import.meta.url).pathname,
        "trusted",
      ),
    ).toBe("active");
    const base = join(api.dataDir, "modules", "notes");
    const [version] = await readdir(base);
    await mkdir(join(base, version ?? "", "assets"), { recursive: true });
    await writeFile(
      join(base, version ?? "", "assets", "logo.svg"),
      "<svg xmlns='http://www.w3.org/2000/svg'/>",
    );

    const fine = await fetch(`${api.base}/api/m/notes/assets/logo.svg`, {
      headers: { cookie: owner },
    });
    expect(fine.status).toBe(200);
    expect(fine.headers.get("x-content-type-options")).toBe("nosniff");
    expect(fine.headers.get("content-security-policy")).toBe("sandbox");

    await writeFile(join(base, version ?? "", "backend-secret.ts"), SOURCE);
    for (const path of [
      "/api/m/notes/assets/..%2fmosaic-module.json",
      "/api/m/notes/assets/..%2fbackend-secret.ts",
      "/api/m/notes/assets/%2e%2e%2fmosaic-module.json",
      "/api/m/notes/assets/..%5cmosaic-module.json",
    ]) {
      const reply = await fetch(`${api.base}${path}`, { headers: { cookie: owner } });
      expect([path, reply.status, (await reply.text()).includes(SOURCE)]).toEqual([
        path,
        404,
        false,
      ]);
    }
    for (const path of [
      "/api/m/notes/assets/../mosaic-module.json",
      "/api/m/notes/assets/../backend-secret.ts",
      "/api/m/notes/assets/./../mosaic-module.json",
    ]) {
      const reply = await rawGet(path, owner);
      expect([path, reply.status]).not.toEqual([path, 200]);
      expect(reply.text).not.toContain(SOURCE);
    }
  });
});

describe("deleting an administrator", () => {
  let hub: ApiHarness;
  let first = "";
  let other = "";
  let otherId = "";

  beforeAll(async () => {
    hub = await startApi();
    first = await signIn(hub);
    const added = await addUser(hub.app.get<Database>(PRISMA), 700100n);
    await hub.admin.query(`UPDATE "user" SET role = 'administrator' WHERE id = $1`, [added.userId]);
    other = added.cookie;
    otherId = added.userId;
  });

  afterAll(async () => {
    await hub.stop();
  });

  const leave = (cookie: string): Promise<Response> =>
    fetch(`${hub.base}/api/account/delete`, {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ confirm: "delete" }),
    });
  const admins = async (): Promise<Array<{ id: string; blocked: boolean }>> =>
    (
      await hub.admin.query(
        `SELECT id, blocked_at IS NOT NULL AS blocked FROM "user" WHERE role = 'administrator'`,
      )
    ).rows;

  test("a failure leaves the account open, with its sessions and files", async () => {
    await hub.admin.query(
      `CREATE FUNCTION refuse_erasure() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'forced'; END $$ LANGUAGE plpgsql`,
    );
    await hub.admin.query(
      `CREATE TRIGGER refuse_erasure BEFORE INSERT ON deleted_account FOR EACH ROW EXECUTE FUNCTION refuse_erasure()`,
    );
    const artifact = await fetch(`${hub.base}/api/artifacts`, {
      method: "POST",
      headers: { cookie: other, "content-type": "application/json" },
      body: JSON.stringify({
        title: "Kept",
        kind: "document",
        content: "# kept",
        mime: "text/markdown",
      }),
    });
    const before = (
      await hub.admin.query(`SELECT count(*)::int AS n FROM artifact WHERE user_id = $1`, [otherId])
    ).rows[0]?.n;
    const refused = await leave(other);
    expect(refused.status).toBe(500);
    await hub.admin.query(`DROP TRIGGER refuse_erasure ON deleted_account`);
    await hub.admin.query(`DROP FUNCTION refuse_erasure()`);

    expect(
      (await hub.admin.query(`SELECT blocked_at FROM "user" WHERE id = $1`, [otherId])).rows[0]
        ?.blocked_at,
    ).toBeNull();
    expect(
      (await fetch(`${hub.base}/api/auth/session`, { headers: { cookie: other } })).status,
    ).toBe(200);
    expect(
      (
        await hub.admin.query(`SELECT count(*)::int AS n FROM artifact WHERE user_id = $1`, [
          otherId,
        ])
      ).rows[0]?.n,
    ).toBe(before);
    expect(artifact.status).toBe(201);
    expect(before).toBeGreaterThan(0);
  });

  test("two administrators leaving at once end with exactly one", async () => {
    const replies = await Promise.all([leave(first), leave(other)]);
    const statuses = replies.map((reply) => reply.status).toSorted();
    expect(statuses).toEqual([200, 409]);
    const left = await admins();
    expect(left).toHaveLength(1);
    expect(left[0]?.blocked).toBe(false);
  });
});
