import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { refreshStaleModelCaches } from "@mosaic/agent/model-cache";
import { createEndpointGuard, ProviderRegistry } from "@mosaic/ai";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { createScopedClient, SecretBox } from "@mosaic/core";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, json, signIn } from "./harness.ts";

setDefaultTimeout(30_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let providerId = "";

const Id = z.object({ id: z.string() });
const Sent = z.object({ messageId: z.string(), runId: z.string() });
const Conversation = z.object({
  id: z.string(),
  title: z.string().nullable(),
  mode: z.string(),
  model: z.object({ providerId: z.string(), model: z.string() }).nullable(),
  thinking: z.enum(["off", "on", "low", "medium", "high"]).nullable(),
  webSearch: z.boolean(),
});
const List = z.object({ conversations: z.array(Conversation) });
const History = z.object({
  messages: z.array(
    z.object({
      role: z.string(),
      text: z.string(),
      fallback: z.object({ from: z.string(), to: z.string(), code: z.string() }).nullable(),
    }),
  ),
});
const Role = z.object({
  role: z.string(),
  model: z.string(),
  effective: z.object({ tools: z.boolean(), contextTokens: z.number().nullable() }),
  fallbacks: z.array(z.object({ providerId: z.string(), model: z.string() })),
});
const Status = z.object({ enabled: z.boolean(), reason: z.string().nullable() });
const Context = z.object({
  measured: z.boolean(),
  model: z.string().nullable(),
  limitTokens: z.number(),
  usedTokens: z.number(),
  nextCostUsd: z.number().nullable(),
  blocks: z.object({ core: z.number(), history: z.number() }),
});

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

const call = apiCall(
  () => api.base,
  () => cookie,
);

async function waitFor<T>(what: string, read: () => Promise<T | null | undefined | false>) {
  const until = Date.now() + 20_000;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
    await Bun.sleep(150);
  }
}

const finished = (runId: string) =>
  waitFor(`run ${runId}`, async () => {
    const run = await json(
      await call("GET", `/api/runs/${runId}`),
      z.object({ status: z.string() }),
    );
    return run.status === "queued" || run.status === "running" ? null : run.status;
  });

const newChat = async (mode = "hub") =>
  (await json(await call("POST", "/api/conversations", { mode }), Id)).id;

async function say(conversationId: string, text: string) {
  const response = await call("POST", `/api/conversations/${conversationId}/messages`, { text });
  expect(response.status).toBe(202);
  const sent = await json(response, Sent);
  await finished(sent.runId);
  return sent;
}

const historyOf = async (conversationId: string) =>
  (await json(await call("GET", `/api/conversations/${conversationId}/messages`), History))
    .messages;

const chatOf = async (conversationId: string) =>
  (await json(await call("GET", "/api/conversations"), List)).conversations.find(
    (row) => row.id === conversationId,
  );

const sentModels = (): string[] =>
  fake.requests.flatMap((request) => {
    const body = z.object({ model: z.string() }).safeParse(request.body);
    return body.success ? [body.data.model] : [];
  });

describe("without a model", () => {
  test("the status says why a message would get no answer, and the switch is its own reason", async () => {
    expect(await json(await call("GET", "/api/ai/status"), Status)).toEqual({
      enabled: true,
      reason: "not_configured",
    });
    expect(await json(await call("PUT", "/api/ai/status", { enabled: false }), Status)).toEqual({
      enabled: false,
      reason: "disabled",
    });
  });

  test("a message sent while AI is off ends in AI_DISABLED", async () => {
    const chat = await newChat();
    const sent = await say(chat, "hello");
    expect(
      await json(await call("GET", `/api/runs/${sent.runId}`), z.looseObject({})),
    ).toMatchObject({ status: "failed", errorCode: "AI_DISABLED" });
    await call("PUT", "/api/ai/status", { enabled: true });
  });
});

describe("a chat with a model", () => {
  beforeAll(async () => {
    fake.route("/models", {
      data: [{ id: "model-a", context_length: 64_000 }, { id: "model-b" }, { id: "model-spare" }],
    });
    providerId = (
      await json(
        await call("POST", "/api/ai/providers", {
          kind: "custom",
          name: "Local",
          baseUrl: fake.url,
          apiKey: "sk-owner-secret-key-123",
        }),
        Id,
      )
    ).id;
    const saved = await call("PUT", "/api/ai/roles/chat", {
      providerId,
      model: "model-a",
      prices: { inputPerM: 1, outputPerM: 2 },
      capabilityOverrides: { contextTokens: 50_000 },
      fallbacks: [{ providerId, model: "model-spare" }],
    });
    expect(saved.status).toBe(200);
    expect(await json(saved, Role)).toMatchObject({
      effective: { tools: true, contextTokens: 50_000 },
      fallbacks: [{ model: "model-spare" }],
    });
  });

  test("a spare repeating the main model is a field error", async () => {
    const response = await call("PUT", "/api/ai/roles/chat", {
      providerId,
      model: "model-a",
      fallbacks: [{ providerId, model: "model-a" }],
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ errors: [{ path: "fallbacks.0" }] });
  });

  test("a chat answers with its own model, and one answer can be made again with another", async () => {
    const chat = await newChat();
    const patched = await call("PATCH", `/api/conversations/${chat}`, {
      model: { providerId, model: "model-b" },
      thinking: "low",
    });
    expect(await json(patched, Conversation)).toMatchObject({
      model: { providerId, model: "model-b" },
      thinking: "low",
    });
    fake.requests.length = 0;
    fake.script({ text: "from b" });
    await say(chat, "which model are you");
    expect(sentModels()).toEqual(["model-b"]);
    expect(fake.requests[0]?.body).toMatchObject({ reasoning_effort: "low" });

    fake.requests.length = 0;
    fake.script({ text: "from spare" });
    const again = await json(
      await call("POST", `/api/conversations/${chat}/regenerate`, {
        model: { providerId, model: "model-spare" },
      }),
      Sent,
    );
    await finished(again.runId);
    expect(sentModels()).toEqual(["model-spare"]);
  });

  test("the main conversation keeps the model of the role", async () => {
    const main = await json(await call("GET", "/api/conversations/main"), Id);
    const response = await call("PATCH", `/api/conversations/${main.id}`, {
      model: { providerId, model: "model-b" },
    });
    expect(response.status).toBe(400);
  });

  test("a foreign connection is a plain 404", async () => {
    const chat = await newChat();
    const response = await call("PATCH", `/api/conversations/${chat}`, {
      model: { providerId: "019d0000-0000-7000-8000-000000000000", model: "x" },
    });
    expect(response.status).toBe(404);
  });

  test("the fast role names a chat once, and the owner's name is left alone", async () => {
    await call("PUT", "/api/ai/roles/fast", { providerId, model: "model-b" });
    const chat = await newChat();
    fake.script({ text: "Sure, here is the plan." }, { text: '"Trip to Acme"' });
    await say(chat, "help me plan a trip to the Acme office next week");
    await waitFor("the title", async () => (await chatOf(chat))?.title === "Trip to Acme");

    await call("PATCH", `/api/conversations/${chat}`, { title: "Mine" });
    fake.requests.length = 0;
    fake.script({ text: "ok" });
    await say(chat, "and the hotel?");
    expect(sentModels()).toEqual(["model-a"]);
    expect((await chatOf(chat))?.title).toBe("Mine");
  });

  test("search finds a chat by its words, export gives it as Markdown", async () => {
    const chat = await newChat();
    fake.script({ text: "The zeppelin leaves at noon." }, { text: "Airship" });
    await say(chat, "when does the zeppelin leave?");
    const found = await json(
      await call("GET", "/api/conversations/search?q=ZEPPELIN"),
      z.object({
        results: z.array(z.object({ conversation: Id, snippet: z.string().nullable() })),
      }),
    );
    expect(found.results.map((row) => row.conversation.id)).toEqual([chat]);
    expect(found.results[0]?.snippet).toContain("zeppelin");

    const file = await json(
      await call("GET", `/api/conversations/${chat}/export`),
      z.object({ fileName: z.string(), markdown: z.string() }),
    );
    expect(file.fileName).toEndWith(".md");
    expect(file.markdown).toContain("when does the zeppelin leave?");
    expect(file.markdown).toContain("The zeppelin leaves at noon.");
  });

  test("the context level is measured by the last answer and prices the next message", async () => {
    const chat = await newChat();
    const before = await json(await call("GET", `/api/conversations/${chat}/context`), Context);
    expect(before).toMatchObject({ measured: false, model: "model-a", limitTokens: 50_000 });
    fake.script({ text: "answer" }, { text: "Title" });
    await say(chat, "question");
    const after = await json(await call("GET", `/api/conversations/${chat}/context`), Context);
    expect(after.measured).toBe(true);
    expect(after.blocks.core).toBeGreaterThan(0);
    expect(after.usedTokens).toBeGreaterThan(after.blocks.core);
    expect(after.nextCostUsd).toBeCloseTo(after.usedTokens / 1_000_000, 8);
  });

  test("when the main model is gone the spare answers and takes the role", async () => {
    const chat = await newChat();
    fake.script({ status: 404 }, { text: "spare speaking" }, { text: "Title" });
    await say(chat, "are you there?");
    expect((await historyOf(chat)).at(-1)).toMatchObject({
      text: "spare speaking",
      fallback: { from: "model-a", to: "model-spare", code: "AI_MODEL_NOT_FOUND" },
    });
    const roles = await json(
      await call("GET", "/api/ai/roles"),
      z.object({ roles: z.array(Role) }),
    );
    expect(roles.roles.find((row) => row.role === "chat")).toMatchObject({
      model: "model-spare",
      fallbacks: [],
    });
  });

  test("a connection's limits are the owner's to set", async () => {
    const response = await call("PATCH", `/api/ai/providers/${providerId}`, {
      requestsPerMinute: 120,
      maxConcurrent: 2,
    });
    expect(await response.json()).toMatchObject({ requestsPerMinute: 120, maxConcurrent: 2 });
  });
});

/** One pass of what the worker does on its timer */
async function renewLists() {
  const prisma = createScopedClient(api.databaseUrl);
  try {
    return await refreshStaleModelCaches({
      prisma,
      secrets: new SecretBox(Buffer.alloc(32).toString("base64")),
      providers: new ProviderRegistry(),
      guardedFetch: createEndpointGuard({ allowPrivate: true, allowHttp: true }).guardedFetch,
      timeoutMs: 5000,
    });
  } finally {
    await prisma.$disconnect();
  }
}

const modelRequests = () => fake.requests.filter((request) => request.path === "/models").length;

describe("the stored model list of a connection", () => {
  const Provider = z.object({
    id: z.string(),
    modelCount: z.number(),
    modelsFetchedAt: z.string().nullable(),
    modelsErrorCode: z.string().nullable(),
  });
  const Models = z.object({
    models: z.array(z.object({ id: z.string() })),
    fetchedAt: z.string().nullable(),
    errorCode: z.string().nullable(),
  });
  let id = "";

  test("comes with a new connection and is read without asking the provider again", async () => {
    fake.route("/models", { data: [{ id: "cached-a" }, { id: "cached-b" }] });
    fake.requests.length = 0;
    const created = await json(
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Cached",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-456",
      }),
      Provider,
    );
    id = created.id;
    expect(created).toMatchObject({ modelCount: 2, modelsErrorCode: null });
    // the list and the question of a new key: whether the list is given to anyone
    expect(modelRequests()).toBe(2);
    const listed = await json(await call("GET", `/api/ai/providers/${id}/models`), Models);
    expect(listed.models.map((model) => model.id)).toEqual(["cached-a", "cached-b"]);
    expect(modelRequests()).toBe(2);
  });

  test("a refresh takes the new list", async () => {
    fake.route("/models", { data: [{ id: "cached-c" }] });
    const refreshed = await json(
      await call("POST", `/api/ai/providers/${id}/models/refresh`),
      Models,
    );
    expect(refreshed.models.map((model) => model.id)).toEqual(["cached-c"]);
  });

  test("a failed or empty refresh keeps the stored list and says why", async () => {
    fake.route("/models", { data: [] });
    const refused = await call("POST", `/api/ai/providers/${id}/models/refresh`);
    expect(refused.status).toBeGreaterThanOrEqual(400);
    expect(await refused.json()).toMatchObject({ code: "AI_PROVIDER_UNAVAILABLE" });
    const kept = await json(await call("GET", `/api/ai/providers/${id}/models`), Models);
    expect(kept.models.map((model) => model.id)).toEqual(["cached-c"]);
    expect(kept.errorCode).toBe("AI_PROVIDER_UNAVAILABLE");
  });

  test("the worker renews lists older than twelve hours", async () => {
    fake.route("/models", { data: [{ id: "cached-d" }] });
    await api.admin.query(
      "UPDATE ai_provider SET models_checked_at = now() - interval '13 hours' WHERE id = $1",
      [id],
    );
    const result = await renewLists();
    expect(result.refreshed).toBeGreaterThanOrEqual(1);
    const listed = await json(await call("GET", `/api/ai/providers/${id}/models`), Models);
    expect(listed.models.map((model) => model.id)).toEqual(["cached-d"]);
    expect(listed.errorCode).toBeNull();
    // a list just tried is left alone until it ages again
    expect((await renewLists()).refreshed).toBe(0);
  });
});

/** A provider that lists its models only to the keys it knows, and remembers what it was sent */
function startGatedProvider(keys: readonly string[]) {
  const sent: Array<string | null> = [];
  const server = Bun.serve({
    port: 0,
    fetch(request) {
      const authorization = request.headers.get("authorization");
      sent.push(authorization);
      return keys.some((key) => authorization === `Bearer ${key}`)
        ? Response.json({ data: [{ id: "gated-a" }] })
        : Response.json({ error: { message: "bad key" } }, { status: 401 });
    },
  });
  return { url: `http://localhost:${server.port}`, sent, stop: () => server.stop(true) };
}

describe("changing a connection", () => {
  const Provider = z.object({
    id: z.string(),
    name: z.string(),
    baseUrl: z.string(),
    keyUnverified: z.boolean(),
  });
  const Models = z.object({ models: z.array(z.object({ id: z.string() })) });
  const Roles = z.object({ roles: z.array(Role) });
  const FIRST = "sk-first-key-000111";
  const SECOND = "sk-second-key-000222";
  let home: ReturnType<typeof startGatedProvider>;
  let away: ReturnType<typeof startGatedProvider>;
  let id = "";

  const stored = async () => {
    const result = await api.admin.query(
      "SELECT api_key_enc, base_url, name FROM ai_provider WHERE id = $1",
      [id],
    );
    return z
      .object({ api_key_enc: z.string(), base_url: z.string(), name: z.string() })
      .parse(result.rows[0]);
  };

  beforeAll(async () => {
    home = startGatedProvider([FIRST, SECOND]);
    away = startGatedProvider([SECOND]);
    const created = await call("POST", "/api/ai/providers", {
      kind: "custom",
      name: "Gated",
      baseUrl: home.url,
      apiKey: FIRST,
    });
    id = (await json(created, Provider)).id;
    await call("PUT", "/api/ai/roles/search", { providerId: id, model: "gated-a" });
  });

  afterAll(async () => {
    await home.stop();
    await away.stop();
  });

  test("a list given to anyone leaves the key unverified until a call is answered", async () => {
    const connect = { kind: "custom", name: "Open", baseUrl: fake.url, apiKey: "sk-never-checked" };
    fake.route("/models", { data: [{ id: "open-a" }] });
    const open = await json(await call("POST", "/api/ai/providers", connect), Provider);
    expect(open.keyUnverified).toBe(true);
    const changed = await json(
      await call("PUT", `/api/ai/providers/${open.id}`, { name: "Open", apiKey: "sk-another-one" }),
      Provider,
    );
    expect(changed.keyUnverified).toBe(true);
    await api.admin.query(
      `INSERT INTO ai_usage (user_id, provider_id, role, model, prompt_tokens, cached_tokens,
         completion_tokens, reasoning_tokens, source)
       SELECT user_id, id, 'chat', 'open-a', 1, 0, 1, 0, 'run:test' FROM ai_provider WHERE id = $1`,
      [open.id],
    );
    const renamed = await json(
      await call("PUT", `/api/ai/providers/${open.id}`, { name: "Open again" }),
      Provider,
    );
    expect(renamed.keyUnverified).toBe(false);
    await call("DELETE", `/api/ai/providers/${open.id}`);
  });

  test("a new name keeps the key and asks the provider nothing", async () => {
    const before = await stored();
    home.sent.length = 0;
    const response = await call("PUT", `/api/ai/providers/${id}`, {
      name: "Renamed",
      baseUrl: home.url,
      apiKey: "",
    });
    expect(await response.json()).toMatchObject({
      name: "Renamed",
      baseUrl: home.url,
      keyUnverified: false,
    });
    expect((await stored()).api_key_enc).toBe(before.api_key_enc);
    expect(home.sent).toEqual([]);
  });

  test("a refused key leaves the working settings as they were", async () => {
    const before = await stored();
    const response = await call("PUT", `/api/ai/providers/${id}`, {
      name: "Broken",
      apiKey: "sk-wrong-key-000333",
    });
    const text = await response.text();
    expect(JSON.parse(text)).toMatchObject({ code: "AI_PROVIDER_AUTH" });
    expect(text).not.toContain("sk-wrong-key-000333");
    expect(await stored()).toEqual(before);
    const kept = await json(await call("GET", `/api/ai/providers/${id}/models`), Models);
    expect(kept.models).toEqual([{ id: "gated-a" }]);
  });

  test("the stored key does not travel to a new address", async () => {
    const before = await stored();
    away.sent.length = 0;
    const response = await call("PUT", `/api/ai/providers/${id}`, {
      name: "Moved",
      baseUrl: away.url,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "AI_KEY_REQUIRED_FOR_ADDRESS" });
    expect(away.sent).toEqual([]);
    expect(await stored()).toEqual(before);
  });

  test("a new address with the key is checked and keeps the roles", async () => {
    const refused = await call("PUT", `/api/ai/providers/${id}`, {
      name: "Moved",
      baseUrl: "not a url",
      apiKey: SECOND,
    });
    expect(await refused.json()).toMatchObject({ code: "AI_ENDPOINT_REJECTED" });

    away.sent.length = 0;
    const response = await call("PUT", `/api/ai/providers/${id}`, {
      name: "Moved",
      baseUrl: `${away.url}/`,
      apiKey: SECOND,
    });
    expect(await response.json()).toMatchObject({ name: "Moved", baseUrl: away.url });
    // the second question carries a made up key: it tells whether the list proves the real one
    expect(away.sent).toEqual([`Bearer ${SECOND}`, "Bearer mosaic-key-check"]);
    const roles = await json(await call("GET", "/api/ai/roles"), Roles);
    expect(roles.roles.find((row) => row.role === "search")?.model).toBe("gated-a");
  });
});
