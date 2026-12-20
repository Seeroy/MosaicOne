import { createStrictEndpointGuard, EndpointRejectedError } from "@mosaic/ai";
import { withProductionGuards } from "@mosaic/ai/testing/guards";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import {
  createDecipheriv,
  createECDH,
  createPublicKey,
  hkdfSync,
  randomBytes,
  verify,
} from "node:crypto";
import { createScopedClient } from "@mosaic/core";
import { writeBotMode } from "@mosaic/instance";
import { z } from "zod";
import { type ApiHarness, startApi, signIn, until } from "./harness.ts";

setDefaultTimeout(60_000);

interface Received {
  path: string;
  authorization: string;
  encoding: string;
  ttl: string;
  body: Buffer;
}

let api: ApiHarness;
let cookie = "";
let userId = "";
const received: Received[] = [];
let answer = 201;

/** A stand-in for the push service of a browser */
const service = Bun.serve({
  port: 0,
  async fetch(request) {
    received.push({
      path: new URL(request.url).pathname,
      authorization: request.headers.get("authorization") ?? "",
      encoding: request.headers.get("content-encoding") ?? "",
      ttl: request.headers.get("ttl") ?? "",
      body: Buffer.from(await request.arrayBuffer()),
    });
    return new Response(null, { status: answer });
  },
});

/** The keys a browser makes for one subscription */
const browser = createECDH("prime256v1");
browser.generateKeys();
const authSecret = randomBytes(16);
const keys = {
  p256dh: browser.getPublicKey().toString("base64url"),
  auth: authSecret.toString("base64url"),
};
const endpoint = () => `http://127.0.0.1:${service.port}/push/device-secret-address`;

/** What the browser does with a message: RFC 8291 over the aes128gcm coding of RFC 8188 */
function decrypt(body: Buffer): unknown {
  const salt = body.subarray(0, 16);
  const idLength = body.readUInt8(20);
  const serverKey = body.subarray(21, 21 + idLength);
  const sealed = body.subarray(21 + idLength);
  const shared = browser.computeSecret(serverKey);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), browser.getPublicKey(), serverKey]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, authSecret, info, 32));
  const cek = Buffer.from(hkdfSync("sha256", ikm, salt, "Content-Encoding: aes128gcm\0", 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, "Content-Encoding: nonce\0", 12));
  const decipher = createDecipheriv("aes-128-gcm", cek, nonce);
  decipher.setAuthTag(sealed.subarray(sealed.length - 16));
  const plain = Buffer.concat([
    decipher.update(sealed.subarray(0, sealed.length - 16)),
    decipher.final(),
  ]);
  // the record ends with a delimiter byte and padding
  return JSON.parse(plain.subarray(0, plain.lastIndexOf(2)).toString("utf8"));
}

/** The VAPID header carries a token signed by the key the browser subscribed with */
function verified(authorization: string, publicKey: string): boolean {
  const match = /^vapid t=([^,]+), k=(.+)$/.exec(authorization);
  const [head, claims, signature] = (match?.[1] ?? "").split(".");
  if (!head || !claims || !signature || match?.[2] !== publicKey) return false;
  const point = Buffer.from(publicKey, "base64url");
  const key = createPublicKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    },
  });
  return verify(
    "sha256",
    Buffer.from(`${head}.${claims}`),
    { key, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"),
  );
}

const call = (method: string, path: string, body?: unknown, as = cookie) =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie: as, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const State = z.object({
  publicKey: z.string(),
  devices: z.array(z.object({ id: z.string(), current: z.boolean() })),
});
const state = async () => State.parse(await (await call("GET", "/push")).json());

const notify = async (title: string, critical: boolean): Promise<string> =>
  String(
    (
      await api.admin.query(
        `INSERT INTO notification (id, user_id, source, title, body, critical, created_at)
         VALUES (gen_random_uuid(), $1, 'core', $2, 'Details', $3, now()) RETURNING id`,
        [userId, title, critical],
      )
    ).rows[0]?.id,
  );

const deliveredAt = async (id: string): Promise<unknown> =>
  (await api.admin.query("SELECT delivered_at FROM notification WHERE id = $1", [id])).rows[0]
    ?.delivered_at;

// a refusal the sender does not retry by itself
const refused = { error_code: 403, description: "Forbidden: bot was blocked by the user" };

beforeAll(async () => {
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user"')).rows[0]?.id);
}, 240_000);

afterAll(async () => {
  await api?.stop();
  await service.stop(true);
}, 60_000);

beforeEach(() => {
  received.length = 0;
  answer = 201;
  api.telegram.clear();
});

describe("subscriptions", () => {
  test("a browser subscribes, and neither its address nor its keys are stored or audited in the clear", async () => {
    const before = await state();
    expect(before.devices).toEqual([]);
    expect(Buffer.from(before.publicKey, "base64url")).toHaveLength(65);

    for (let count = 0; count < 2; count += 1)
      expect(
        (await call("POST", "/push/subscriptions", { endpoint: endpoint(), keys })).status,
      ).toBe(200);
    const after = await state();
    // the same address replaces itself
    expect(after.devices.map((device) => device.current)).toEqual([true]);
    expect(after.publicKey).toBe(before.publicKey);

    const stored = JSON.stringify(
      (
        await api.admin.query(
          "SELECT (SELECT json_agg(p) FROM push_subscription p) AS subs, (SELECT json_agg(s) FROM app_setting s) AS settings, (SELECT json_agg(a) FROM audit_log a) AS audit",
        )
      ).rows[0],
    );
    expect(stored).not.toContain("device-secret-address");
    expect(stored).not.toContain(keys.auth);
    expect(stored).toContain("notifications.push.subscribe");
  });

  test("a broken subscription and an unknown device are refused, and so is a caller without a session", async () => {
    expect(
      (await call("POST", "/push/subscriptions", { endpoint: "ftp://acme.test/x", keys })).status,
    ).toBe(400);
    expect(
      (
        await call("POST", "/push/subscriptions", {
          endpoint: endpoint(),
          keys: { p256dh: "x", auth: "y" },
        })
      ).status,
    ).toBe(400);
    expect(
      (await call("DELETE", "/push/subscriptions/019d0000-0000-7000-8000-000000000000")).status,
    ).toBe(404);
    expect((await call("GET", "/push", undefined, "")).status).toBe(401);
  });
});

describe("the fallback", () => {
  test("a critical notification Telegram refuses comes as an encrypted, signed push", async () => {
    api.telegram.fail("sendMessage", refused, 1);
    const id = await notify("Spending limit reached", true);
    await until(() => received.length > 0, "the push");
    const push = received[0];
    expect(push?.encoding).toBe("aes128gcm");
    expect(push?.ttl).toBe("86400");
    expect(verified(push?.authorization ?? "", (await state()).publicKey)).toBe(true);
    expect(push?.body.toString("utf8")).not.toContain("Spending limit");
    expect(decrypt(push?.body ?? Buffer.alloc(0))).toEqual({
      id,
      title: "Spending limit reached",
      body: "Details",
      url: "/notifications",
    });
    await until(async () => (await deliveredAt(id)) !== null, "the mark");
  });

  test("an ordinary one waits for Telegram, and a working Telegram needs no push", async () => {
    api.telegram.fail("sendMessage", refused, 1);
    const ordinary = await notify("Water the plant", false);
    await until(async () => (await deliveredAt(ordinary)) !== null, "the retry in Telegram");
    const critical = await notify("New sign-in", true);
    await until(async () => (await deliveredAt(critical)) !== null, "the delivery");
    expect(received).toEqual([]);
  });

  test("a failure that may pass is retried first, the push comes when Telegram has had every try", async () => {
    const failing = { error_code: 400, description: "Bad Request: chat is unavailable" };
    api.telegram.fail("sendMessage", failing, 1);
    const once = await notify("Backup is late", true);
    await until(async () => (await deliveredAt(once)) !== null, "the retry in Telegram");
    expect(received).toEqual([]);

    api.telegram.clear();
    api.telegram.fail("sendMessage", failing, 10);
    const stubborn = await notify("Backup is lost", true);
    await until(() => received.length > 0, "the push");
    const tries = api.telegram
      .of("sendMessage")
      .filter((item) => String(item.payload["text"]).includes("lost"));
    expect(tries.length).toBeGreaterThanOrEqual(3);
    await until(async () => (await deliveredAt(stubborn)) !== null, "the mark");
  });

  test("a subscription the push service dropped is forgotten", async () => {
    answer = 410;
    api.telegram.fail("sendMessage", refused, 1);
    await notify("Backup failed", true);
    await until(async () => (await state()).devices.length === 0, "the clean up");
    expect(received).toHaveLength(1);
  });

  test("signing the browser out ends its pushes", async () => {
    const other = await signIn(api);
    await call("POST", "/push/subscriptions", { endpoint: endpoint(), keys }, other);
    expect((await state()).devices.map((device) => device.current)).toEqual([false]);
    expect((await call("POST", "/auth/logout", undefined, other)).ok).toBe(true);
    expect((await state()).devices).toEqual([]);
    api.telegram.fail("sendMessage", refused, 1);
    const id = await notify("Another sign-in", true);
    await until(async () => (await deliveredAt(id)) !== null, "the retry in Telegram");
    expect(received).toEqual([]);
  });

  test("with the bot off the critical ones are pushed and the rest wait for Telegram", async () => {
    await call("POST", "/push/subscriptions", { endpoint: endpoint(), keys });
    const prisma = createScopedClient(api.databaseUrl);
    await writeBotMode(prisma, "off");
    // what earlier tests left on the way is not part of this one
    await api.admin.query(
      "UPDATE notification SET delivered_at = now() WHERE delivered_at IS NULL",
    );
    received.length = 0;
    const ordinary = await notify("Weekly numbers", false);
    const critical = await notify("Disk is full", true);
    await until(async () => (await deliveredAt(critical)) !== null, "the push");
    expect(received).toHaveLength(1);
    // a message of an earlier test may still be on its way, only these two are judged
    const sent = JSON.stringify(api.telegram.of("sendMessage"));
    expect(sent).not.toContain("Weekly numbers");
    expect(sent).not.toContain("Disk is full");
    expect(await deliveredAt(ordinary)).toBeNull();
    await writeBotMode(prisma, null);
    await until(async () => (await deliveredAt(ordinary)) !== null, "Telegram again");
    expect(received).toHaveLength(1);
    await prisma.$disconnect();
  });
});

describe("the guard of production", () => {
  test("refuses a private address, though the tests stand local fixtures in for public hosts", async () => {
    await withProductionGuards(async () => {
      const guard = createStrictEndpointGuard({ allowHttp: true });
      await expect(guard.guardedFetch("http://127.0.0.1:9/")).rejects.toBeInstanceOf(
        EndpointRejectedError,
      );
      expect((await guard.checkEndpoint("http://127.0.0.1:9/")).ok).toBe(false);
    });
  });
});
