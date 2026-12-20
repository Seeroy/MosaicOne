import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { totpCode, totpStep } from "@mosaic/core";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

const NOTES = new URL("../../../modules/notes/", import.meta.url).pathname;
const KEY = "sk-owner-acme-key-987654";

let api: ApiHarness;
let fake: FakeOpenAi;
let fixture = "";
/** a session that opened dangerous actions with a code */
let cookie = "";
let plainCookie = "";

const manifest = {
  manifestVersion: 1,
  id: "acme.vault",
  slug: "vault",
  name: { ru: "Сейф Acme", en: "Acme Vault" },
  version: "0.1.0",
  description: { ru: "Просит права владельца", en: "Asks for the owner's rights" },
  author: { name: "Acme" },
  license: "MIT",
  tile: { color: "core", icon: "star" },
  engines: { mosaic: ">=0.0.0" },
  permissions: { artifacts: true, aiProvider: true, network: ["localhost"] },
  backend: { entry: "backend/index.js" },
};

/** the address of the fake provider is only known now, so the module is written out for this run */
const backend = (baseUrl: string): string => `
import { defineBackend, defineProvider } from "@mosaic/sdk";

export default defineBackend({
  activate(ctx) {
    ctx.http.routes([
      {
        method: "POST",
        path: "/files",
        handler: async ({ userId }) => ({
          status: 200,
          body: await ctx.artifacts.create({ userId, kind: "document", title: "Report", content: "hello" }),
        }),
      },
      {
        method: "GET",
        path: "/files",
        handler: async ({ userId }) => ({ status: 200, body: { items: await ctx.artifacts.list(userId) } }),
      },
      {
        method: "GET",
        path: "/look",
        handler: async ({ userId, query }) => ({
          status: 200,
          body: { found: await ctx.artifacts.get(userId, String(query["id"])) },
        }),
      },
    ]);
    ctx.ai.providers.register(
      defineProvider({ id: "vault", label: "Acme Vault AI", baseUrl: ${JSON.stringify(baseUrl)} }),
    );
  },
});
`;

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const Problem = z.object({
  code: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});
const Grants = z.object({
  grants: z.array(
    z.object({ id: z.string(), hosts: z.array(z.string()), grantedAt: z.string().nullable() }),
  ),
});
const Packages = z.object({ packages: z.array(Grants.extend({ slug: z.string() })) });
const Ref = z.object({ id: z.string() });

const problemOf = async (response: Response): Promise<z.output<typeof Problem>> =>
  Problem.parse(await response.json());

const grantsOf = async (slug: string): Promise<z.output<typeof Grants>["grants"]> =>
  Packages.parse(await (await call("GET", "/modules/packages")).json()).packages.find(
    (item) => item.slug === slug,
  )?.grants ?? [];

const allow = (grant: string, withCookie?: string): Promise<Response> =>
  call("PUT", `/modules/packages/vault/grants/${grant}`, undefined, withCookie);
const takeBack = (grant: string): Promise<Response> =>
  call("DELETE", `/modules/packages/vault/grants/${grant}`);

async function auditOf(action: string): Promise<{ result: string; count: number }[]> {
  // entries of a route are written after the answer is sent
  await Bun.sleep(300);
  const found = await api.admin.query(
    "SELECT result::text AS result, count(*)::int AS count FROM audit_log WHERE action = $1 GROUP BY result ORDER BY result",
    [action],
  );
  return z.array(z.object({ result: z.string(), count: z.number() })).parse(found.rows);
}

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  plainCookie = await signIn(api);
  const setup = z
    .object({ secret: z.string() })
    .parse(await (await call("POST", "/security/totp/setup")).json());
  await call("POST", "/security/totp/enable", {
    code: totpCode(setup.secret, totpStep(new Date())),
  });
  // inside the repository, so the fixture resolves @mosaic/sdk like the committed ones
  fixture = await mkdtemp(join(new URL("./fixtures/", import.meta.url).pathname, ".vault-"));
  await Bun.write(join(fixture, "mosaic-module.json"), JSON.stringify(manifest));
  await Bun.write(join(fixture, "src/backend/index.ts"), backend(`${fake.url}/v1`));
  const installed = await api.installModule(fixture, "isolated");
  if (installed !== "active") {
    const row = await api.admin.query("SELECT last_error FROM module_package WHERE slug = $1", [
      "vault",
    ]);
    throw new Error(String(row.rows[0]?.last_error));
  }
  expect(await api.installModule(NOTES, "builtin")).toBe("active");
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
  if (fixture) await rm(fixture, { recursive: true, force: true });
}, 60_000);

describe("installing gives nothing", () => {
  test("the package says what it asks for, and none of it is granted", async () => {
    expect(await grantsOf("vault")).toEqual([
      { id: "artifacts", hosts: [], grantedAt: null },
      { id: "aiProvider", hosts: ["localhost"], grantedAt: null },
    ]);
    expect(await grantsOf("notes")).toEqual([]);
  });

  test("a call without the grant is refused with a code that names it", async () => {
    const refused = await call("POST", "/m/vault/files");
    expect(refused.status).toBe(403);
    expect(await problemOf(refused)).toMatchObject({
      code: "MODULE_GRANT_REQUIRED",
      params: { module: "vault", grant: "artifacts" },
    });
    const stored = await api.admin.query("SELECT 1 FROM artifact WHERE module_id = 'vault'");
    expect(stored.rowCount).toBe(0);
    expect(await auditOf("module.vault.artifacts.create")).toEqual([
      { result: "failed", count: 1 },
    ]);
  });
});

describe("only the owner's hand gives the right", () => {
  test("it needs a code, and no API token can do it", async () => {
    const noCode = await allow("artifacts", plainCookie);
    expect(noCode.status).toBe(403);
    expect((await problemOf(noCode)).code).toBe("STEP_UP_REQUIRED");

    const minted = z.object({ secret: z.string() }).parse(
      await (
        await call("POST", "/tokens", {
          name: "Script",
          permissions: { settings: "write", modules: "write" },
          modules: ["vault"],
        })
      ).json(),
    );
    for (const method of ["PUT", "DELETE"]) {
      const answer = await fetch(`${api.base}/api/modules/packages/vault/grants/artifacts`, {
        method,
        headers: { authorization: `Bearer ${minted.secret}` },
      });
      expect(answer.status).toBe(403);
    }
    expect((await grantsOf("vault")).every((grant) => grant.grantedAt === null)).toBe(true);
  });

  test("a right the package does not ask for cannot be given", async () => {
    const answer = await call("PUT", "/modules/packages/notes/grants/artifacts");
    expect(answer.status).toBe(409);
    expect((await problemOf(answer)).code).toBe("MODULE_GRANT_NOT_APPLICABLE");
    expect((await allow("secrets")).status).toBe(400);
  });
});

describe("the artifact library through the isolated host", () => {
  test("the yes works at once, and the module sees only what it made", async () => {
    const own = Ref.extend({ moduleId: z.string().nullable().optional() }).parse(
      await (
        await call("POST", "/artifacts", { kind: "document", title: "Private", content: "x" })
      ).json(),
    );
    expect((await allow("artifacts")).status).toBe(200);
    const made = await call("POST", "/m/vault/files");
    expect(made.status).toBe(200);
    const id = Ref.parse(await made.json()).id;

    const listed = z
      .object({ items: z.array(Ref) })
      .parse(await (await call("GET", "/m/vault/files")).json());
    expect(listed.items.map((item) => item.id)).toEqual([id]);

    const Found = z.object({ found: z.object({ text: z.string().nullable() }).nullable() });
    const mine = await (await call("GET", `/m/vault/look?id=${id}`)).json();
    expect(Found.parse(mine).found?.text).toBe("hello");
    const foreign = await (await call("GET", `/m/vault/look?id=${own.id}`)).json();
    expect(Found.parse(foreign).found).toBeNull();

    expect(await auditOf("module.grant")).toEqual(
      expect.arrayContaining([{ result: "success", count: 1 }]),
    );
  });

  test("taking it back stops the very next call, without a reinstall", async () => {
    expect((await takeBack("artifacts")).status).toBe(200);
    const refused = await call("GET", "/m/vault/files");
    expect(refused.status).toBe(403);
    expect((await problemOf(refused)).code).toBe("MODULE_GRANT_REQUIRED");
    expect(await auditOf("module.revoke")).toEqual([{ result: "success", count: 1 }]);
  });
});

const keyedRequests = () =>
  fake.requests.filter((request) => request.headers["authorization"]?.includes(KEY) === true);

describe("an AI provider of the isolated module", () => {
  let providerId = "";
  let conversationId = "";

  const Run = z.object({ status: z.string(), errorCode: z.string().nullable() });

  async function say(text: string): Promise<{ runId: string; run: z.output<typeof Run> }> {
    const sent = await call("POST", `/conversations/${conversationId}/messages`, { text });
    expect(sent.status).toBe(202);
    const { runId } = z.object({ runId: z.string() }).parse(await sent.json());
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const run = Run.parse(await (await call("GET", `/runs/${runId}`)).json());
      if (!["queued", "running"].includes(run.status)) return { runId, run };
      await Bun.sleep(100);
    }
    throw new Error("the run did not finish");
  }

  test("it can be connected, but the key goes nowhere before the yes", async () => {
    const created = await call("POST", "/ai/providers", {
      kind: "vault",
      name: "Vault",
      baseUrl: "https://elsewhere.test/v1",
      apiKey: KEY,
    });
    expect(created.status).toBe(201);
    const text = await created.text();
    expect(text).not.toContain(KEY);
    // the address is the module's own, whatever was typed
    expect(JSON.parse(text)).toMatchObject({ baseUrl: `${fake.url}/v1` });
    providerId = Ref.parse(JSON.parse(text)).id;

    fake.route("/v1/models", { data: [{ id: "model-a" }] });
    const models = await call("GET", `/ai/providers/${providerId}/models`);
    expect(models.status).toBe(403);
    expect(await problemOf(models)).toMatchObject({
      code: "MODULE_GRANT_REQUIRED",
      params: { module: "vault", grant: "aiProvider" },
    });
    expect(keyedRequests()).toEqual([]);
  });

  test("after the yes a chat runs through it and is counted against the run", async () => {
    expect((await allow("aiProvider")).status).toBe(200);
    expect((await call("GET", `/ai/providers/${providerId}/models`)).status).toBe(200);
    expect((await call("PUT", "/ai/roles/chat", { providerId, model: "model-a" })).status).toBe(
      200,
    );
    conversationId = Ref.parse(await (await call("GET", "/conversations/main")).json()).id;

    fake.script({ text: "Hello from the vault" });
    const { runId, run } = await say("hi");
    expect(run).toMatchObject({ status: "completed" });
    const usage = await api.admin.query("SELECT source FROM ai_usage WHERE source = $1", [
      `run:${runId}`,
    ]);
    expect(usage.rowCount).toBeGreaterThan(0);
    expect(keyedRequests().length).toBeGreaterThan(0);
  });

  test("taken back, the next run fails with the code and nothing is sent", async () => {
    expect((await takeBack("aiProvider")).status).toBe(200);
    fake.requests.length = 0;
    const { run } = await say("again");
    expect(run).toMatchObject({ status: "failed", errorCode: "MODULE_GRANT_REQUIRED" });
    expect(keyedRequests()).toEqual([]);
    const logged = await api.admin.query(
      "SELECT 1 FROM audit_log WHERE action = 'module.vault.ai.providers.request' AND result::text = 'failed'",
    );
    expect(logged.rowCount).toBeGreaterThan(0);
    const leaked = await api.admin.query(
      "SELECT 1 FROM audit_log WHERE row_to_json(audit_log)::text LIKE $1",
      [`%${KEY}%`],
    );
    expect(leaked.rowCount).toBe(0);
  });
});
