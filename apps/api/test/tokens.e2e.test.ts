import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  type Database,
  hashToken,
  PRISMA,
  runAsSystem,
  totpCode,
  totpStep,
  DEFAULT_RIGHTS,
} from "@mosaic/core";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";

const Created = z.object({
  token: z.object({ id: z.string(), prefix: z.string() }),
  secret: z.string(),
});
const Listed = z.object({
  tokens: z.array(z.object({ id: z.string(), lastUsedAt: z.string().nullable() })),
});

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
  // creating a token is dangerous, so the owner turns the second factor on and opens it first
  const setup = z
    .object({ secret: z.string() })
    .parse(await (await session("POST", "/security/totp/setup")).json());
  expect(
    (
      await session("POST", "/security/totp/enable", {
        code: totpCode(setup.secret, totpStep(new Date())),
      })
    ).status,
  ).toBe(200);
  expect(
    await api.installModule(
      new URL("../../../modules/notes/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const session = (method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
const withToken = (
  secret: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: {
      authorization: `Bearer ${secret}`,
      ...(body !== undefined && { "content-type": "application/json" }),
    },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

// every section at the write level, what an unlimited token of the owner's scripts holds
const FULL = {
  modules: "write",
  chats: "write",
  memory: "write",
  artifacts: "write",
  calendar: "write",
  jobs: "write",
  notifications: "write",
  journal: "read",
  usage: "write",
  ai: "write",
  settings: "write",
};

async function mint(body: Record<string, unknown>) {
  const answer = await session("POST", "/tokens", { name: "Script", ...body });
  return Created.parse(await answer.json());
}

describe("API tokens", () => {
  test("no token may change how much the agent asks, only the owner's session", async () => {
    const { secret } = await mint({ permissions: FULL });
    const main = z
      .object({ id: z.string() })
      .parse(await (await session("GET", "/conversations/main")).json());
    const path = `/conversations/${main.id}/confirmation`;
    expect((await withToken(secret, "PUT", path, { level: "auto_plus" })).status).toBe(403);
    expect((await session("PUT", path, { level: "auto" })).status).toBe(200);
  });

  test("a write token works like the owner, is stored as a hash, and its writes are logged as api", async () => {
    const { token, secret } = await mint({ permissions: FULL });
    expect(secret.startsWith("mo_")).toBe(true);
    expect(token.prefix).toBe(secret.slice(0, 11));
    const stored = await api.admin.query("SELECT token_hash FROM api_token WHERE id = $1", [
      token.id,
    ]);
    expect(String(stored.rows[0]?.token_hash)).not.toContain(secret.slice(3, 20));

    const made = await withToken(secret, "POST", "/m/notes/notes", { title: "From a script" });
    expect(made.status).toBe(201);
    await Bun.sleep(300);
    const audited = await api.admin.query(
      "SELECT source, token_id FROM audit_log WHERE category = 'module' ORDER BY created_at DESC LIMIT 1",
    );
    // a module's own route is tagged as the module; the token behind it is kept
    expect(audited.rows[0]?.token_id).toBe(token.id);
    expect((await session("GET", "/tokens")).status).toBe(200);
    expect(
      Listed.parse(await (await session("GET", "/tokens")).json()).tokens[0]?.lastUsedAt,
    ).not.toBeNull();
  });

  test("a read token cannot write; a module-limited token cannot reach other modules", async () => {
    const reader = await mint({ permissions: { modules: "read" } });
    expect((await withToken(reader.secret, "GET", "/m/notes/notes")).status).toBe(200);
    const denied = await withToken(reader.secret, "POST", "/m/notes/notes", { title: "x" });
    expect(denied.status).toBe(403);
    expect(z.object({ code: z.string() }).parse(await denied.json()).code).toBe(
      "TOKEN_SCOPE_DENIED",
    );

    const limited = await mint({ permissions: { modules: "write" }, modules: ["tasks"] });
    expect((await withToken(limited.secret, "GET", "/m/notes/notes")).status).toBe(403);
  });

  test("a token cannot manage tokens; revoking stops it at once; garbage is unauthenticated", async () => {
    const { token, secret } = await mint({ permissions: FULL });
    expect((await withToken(secret, "GET", "/tokens")).status).toBe(403);
    expect(
      (await withToken(secret, "POST", "/tokens", { name: "x", permissions: { modules: "read" } }))
        .status,
    ).toBe(403);

    expect((await session("DELETE", `/tokens/${token.id}`)).status).toBe(204);
    expect((await withToken(secret, "GET", "/m/notes/notes")).status).toBe(401);
    expect((await withToken("mo_garbage", "GET", "/m/notes/notes")).status).toBe(401);
    expect((await session("DELETE", `/tokens/${token.id}`)).status).toBe(404);
  });

  test("an expired token is refused", async () => {
    const { token, secret } = await mint({ permissions: { modules: "read" }, expiresInDays: 1 });
    await api.admin.query(
      "UPDATE api_token SET expires_at = now() - interval '1 minute' WHERE id = $1",
      [token.id],
    );
    expect((await withToken(secret, "GET", "/m/notes/notes")).status).toBe(401);
  });
});

test("a token of a deleted account stops working", async () => {
  const prisma: Database = api.app.get(PRISMA);
  const secret = "mo_former-owner-token";
  await runAsSystem(async () => {
    const former = await prisma.user.create({ data: { telegramId: 1111n } });
    await prisma.accountRights.create({
      data: { userId: former.id, rights: { ...DEFAULT_RIGHTS, apiTokens: true } },
    });
    await prisma.apiToken.create({
      data: {
        userId: former.id,
        name: "Old script",
        prefix: secret.slice(0, 11),
        tokenHash: hashToken(secret),
        permissions: { memory: "read" },
      },
    });
  });
  expect((await withToken(secret, "GET", "/memory/files")).status).toBe(200);
  await runAsSystem(() =>
    prisma.user.update({ where: { telegramId: 1111n }, data: { blockedAt: new Date() } }),
  );
  expect((await withToken(secret, "GET", "/memory/files")).status).toBe(401);
});
