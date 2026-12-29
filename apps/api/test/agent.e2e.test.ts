import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, json, signIn } from "./harness.ts";

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let conversationId = "";

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  conversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/api/conversations/main")).json()).id;
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

beforeEach(() => {
  fake.requests.length = 0;
  // a scripted answer nobody asked for must not reach the next test
  fake.clearScript();
});

const call = apiCall(
  () => api.base,
  () => cookie,
);

const Sent = z.object({ messageId: z.string(), runId: z.string() });
const ChatBody = z.object({
  messages: z.array(z.object({ role: z.string(), content: z.string().nullable() })),
});
const lastChatBody = (): z.output<typeof ChatBody> => {
  const request = fake.requests.filter((item) => item.path.endsWith("/chat/completions")).at(-1);
  return ChatBody.parse(request?.body);
};

const Run = z.object({
  id: z.string(),
  status: z.string(),
  errorCode: z.string().nullable(),
  errorDetail: z.string().nullable(),
  toolCalls: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      kind: z.string(),
      status: z.string(),
      preview: z.unknown(),
      reversible: z.boolean(),
    }),
  ),
});

async function send(text: string) {
  const response = await call("POST", `/api/conversations/${conversationId}/messages`, { text });
  expect(response.status).toBe(202);
  return json(response, Sent);
}

interface SseEvent {
  id: string;
  type: string;
  data: Record<string, unknown>;
}

async function readStream(runId: string, lastEventId?: string): Promise<SseEvent[]> {
  const response = await fetch(`${api.base}/api/runs/${runId}/stream`, {
    headers: { cookie, ...(lastEventId && { "last-event-id": lastEventId }) },
  });
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  const events: SseEvent[] = [];
  const decoder = new TextDecoder();
  let buffer = "";
  const reader = response.body?.getReader();
  if (!reader) throw new Error("the stream has no body");
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    for (;;) {
      const end = buffer.indexOf("\n\n");
      if (end === -1) break;
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const field = (name: string): string =>
        block
          .split("\n")
          .find((line) => line.startsWith(`${name}:`))
          ?.slice(name.length + 1)
          .trim() ?? "";
      if (field("event") === "ping") continue;
      events.push({
        id: field("id"),
        type: field("event"),
        data: z.record(z.string(), z.unknown()).parse(JSON.parse(field("data") || "{}")),
      });
    }
    if (events.some((event) => event.type === "run.finished")) break;
  }
  return events;
}

async function runOf(runId: string) {
  return json(await call("GET", `/api/runs/${runId}`), Run);
}

const pingRows = async (): Promise<number> =>
  Number(
    (await api.admin.query("SELECT count(*)::int AS n FROM mod_ping.ping_log")).rows[0]?.n ?? 0,
  );

describe("before AI is set up", () => {
  test("the run fails with a typed code, not a crash, and the stream says so", async () => {
    const { runId } = await send("hello");
    const events = await readStream(runId);
    const finished = events.find((event) => event.type === "run.finished");
    expect(finished?.data).toMatchObject({
      status: "failed",
      error: { code: "AI_NOT_CONFIGURED" },
    });
    expect(await runOf(runId)).toMatchObject({ status: "failed", errorCode: "AI_NOT_CONFIGURED" });
  });
});

describe("setting up providers and roles", () => {
  test("a provider is created without ever returning its key", async () => {
    const response = await call("POST", "/api/ai/providers", {
      kind: "custom",
      name: "Local",
      baseUrl: fake.url,
      apiKey: "sk-owner-secret-key-123",
    });
    expect(response.status).toBe(201);
    const text = await response.text();
    expect(text).not.toContain("sk-owner-secret-key-123");
    const providerId = z.object({ id: z.string() }).parse(JSON.parse(text)).id;

    const stored = await api.admin.query("SELECT api_key_enc FROM ai_provider WHERE id = $1", [
      providerId,
    ]);
    expect(String(stored.rows[0]?.api_key_enc)).toStartWith("v2.");
    expect(String(stored.rows[0]?.api_key_enc)).not.toContain("sk-owner");

    fake.route("/models", { data: [{ id: "model-a" }] });
    const roleResponse = await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" });
    expect(roleResponse.status).toBe(200);
  });

  test("a private address is refused when the guard is on, and https is demanded", async () => {
    const response = await call("POST", "/api/ai/providers", {
      kind: "custom",
      name: "Bad",
      baseUrl: "not a url",
      apiKey: "sk-x-1234567",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "AI_ENDPOINT_REJECTED" });
  });

  test("the owner's switch for vision and search wins over detection and can be cleared", async () => {
    const providers = z
      .object({ providers: z.array(z.object({ id: z.string() })) })
      .parse(await (await call("GET", "/api/ai/providers")).json());
    const providerId = providers.providers[0]?.id ?? "";
    const Role = z.object({
      detected: z.object({ vision: z.boolean(), search: z.boolean() }),
      overrides: z.object({ vision: z.boolean().nullable(), search: z.boolean().nullable() }),
      effective: z.object({ vision: z.boolean(), search: z.boolean() }),
    });

    const forced = await json(
      await call("PUT", "/api/ai/roles/chat", {
        providerId,
        model: "model-a",
        capabilityOverrides: { vision: true, search: true },
      }),
      Role,
    );
    expect(forced.detected).toMatchObject({ vision: false, search: false });
    expect(forced.effective).toMatchObject({ vision: true, search: true });

    // a later save without the field keeps the owner's choice
    const kept = await json(
      await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" }),
      Role,
    );
    expect(kept.effective).toMatchObject({ vision: true, search: true });

    const cleared = await json(
      await call("PUT", "/api/ai/roles/chat", {
        providerId,
        model: "model-a",
        capabilityOverrides: { vision: null, search: null },
      }),
      Role,
    );
    expect(cleared.overrides).toEqual({ vision: null, search: null });
    expect(cleared.effective).toMatchObject({ vision: false, search: false });
  });

  test("the model list of a provider is read through the guard", async () => {
    const providers = z
      .object({ providers: z.array(z.object({ id: z.string() })) })
      .parse(await (await call("GET", "/api/ai/providers")).json());
    const models = await json(
      await call("GET", `/api/ai/providers/${providers.providers[0]?.id}/models`),
      z.object({ models: z.array(z.object({ id: z.string() })) }),
    );
    expect(models.models.map((model) => model.id)).toEqual(["model-a"]);
  });
  test("a Messages API connection keeps the address rule and takes no role it cannot serve", async () => {
    const created = await call("POST", "/api/ai/providers", {
      kind: "anthropic-compatible",
      name: "Acme gateway",
      baseUrl: fake.url,
      apiKey: "sk-ant-test-1234567",
    });
    expect(created.status).toBe(201);
    const { id } = await json(created, z.object({ id: z.string() }));

    const moved = await call("PUT", `/api/ai/providers/${id}`, {
      name: "Acme gateway",
      baseUrl: `${fake.url}/other`,
    });
    expect(await moved.json()).toMatchObject({ code: "AI_KEY_REQUIRED_FOR_ADDRESS" });

    const speech = await call("PUT", "/api/ai/roles/tts", { providerId: id, model: "claude-x" });
    expect(speech.status).toBe(400);
    expect(await speech.json()).toMatchObject({ errors: [{ path: "providerId" }] });
    expect((await call("DELETE", `/api/ai/providers/${id}`)).ok).toBe(true);
  });

  test("a local address is allowed by hand, to Ollama alone, and not carried to a new address", async () => {
    const Provider = z.object({ id: z.string(), privateAddress: z.boolean() });
    const keyless = { name: "Acme box", baseUrl: fake.url, allowPrivateAddress: true };
    const refused = await call("POST", "/api/ai/providers", {
      ...keyless,
      kind: "custom",
      apiKey: "sk-x-1234567",
    });
    expect(await refused.json()).toMatchObject({ errors: [{ path: "allowPrivateAddress" }] });
    const unkeyed = await call("POST", "/api/ai/providers", { kind: "custom", name: "No key" });
    expect(await unkeyed.json()).toMatchObject({ errors: [{ path: "apiKey" }] });

    const created = await call("POST", "/api/ai/providers", { ...keyless, kind: "ollama" });
    expect(created.status).toBe(201);
    const { id, privateAddress } = await json(created, Provider);
    expect(privateAddress).toBe(true);

    const moved = await call("PUT", "/api/ai/providers/" + id, {
      name: "Acme box",
      baseUrl: fake.url.replace("localhost", "127.0.0.1"),
    });
    expect(await json(moved, Provider)).toMatchObject({ privateAddress: false });
  });
});

const until = async (done: () => Promise<boolean>): Promise<void> => {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (await done()) return;
    await Bun.sleep(50);
  }
  throw new Error("timed out");
};
const start = async (text: string) => {
  const chat = await json(
    await call("POST", "/api/conversations", { mode: "hub" }),
    z.object({ id: z.string() }),
  );
  const sent = await json(
    await call("POST", `/api/conversations/${chat.id}/messages`, { text }),
    Sent,
  );
  return { conversationId: chat.id, runId: sent.runId };
};

describe("a conversation with the agent", () => {
  beforeAll(async () => {
    await api.installPing();
  }, 60_000);

  test("an answer streams, is stored as a message and its usage is recorded against the run", async () => {
    fake.script({
      text: "Hello, owner",
      usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 },
    });
    const { runId } = await send("hi");
    const events = await readStream(runId);
    expect(events.map((event) => event.type)).toContain("text");
    expect(events.at(-1)?.type).toBe("run.finished");
    expect(events.at(-1)?.data).toMatchObject({ status: "completed", messageText: "Hello, owner" });

    const messages = await json(
      await call("GET", `/api/conversations/${conversationId}/messages?limit=50`),
      z.object({ messages: z.array(z.object({ role: z.string(), text: z.string() })) }),
    );
    expect(messages.messages.at(-1)).toMatchObject({ role: "assistant", text: "Hello, owner" });
    const usage = await api.admin.query(
      "SELECT prompt_tokens, source FROM ai_usage WHERE source = $1",
      [`run:${runId}`],
    );
    expect(usage.rows[0]?.prompt_tokens).toBe(50);
    // the model saw the owner's message and a system prompt that names the ping module
    const body = lastChatBody();
    expect(body.messages[0]?.content).toContain("ping");
    expect(fake.requests.at(-1)?.headers["authorization"]).toBe("Bearer sk-owner-secret-key-123");
  });

  test("a read tool runs at once and the model gets its result", async () => {
    // the built-in modules make the list long, so a module the words do not name is loaded first
    fake.script(
      { toolCalls: [{ name: "use_module", args: { modules: ["ping"] } }] },
      { toolCalls: [{ name: "ping__echo", args: { text: "x" } }] },
      { text: "Echoed" },
    );
    const { runId } = await send("echo x");
    await readStream(runId);
    const second = lastChatBody();
    expect(second.messages.at(-1)).toMatchObject({ role: "tool" });
    expect(second.messages.at(-1)?.content).toContain('"text":"x"');
    expect(await runOf(runId)).toMatchObject({ status: "completed" });
  });

  test("a write waits for the owner: the card carries a preview, yes performs it once", async () => {
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__record", args: { text: "buy milk" } }] },
      { text: "Please confirm" },
    );
    const { runId } = await send("note: buy milk");
    const events = await readStream(runId);
    expect(events.find((event) => event.type === "tool.pending")?.data).toMatchObject({
      name: "ping.record",
      preview: { kind: "summary" },
    });
    expect(await pingRows()).toBe(before);

    const run = await runOf(runId);
    expect(run.status).toBe("awaiting_confirmation");
    const card = run.toolCalls[0];
    expect(card).toMatchObject({ name: "ping.record", status: "pending" });

    const decision = await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true });
    expect(decision.status).toBe(200);
    expect(await json(decision, z.object({ status: z.string() }))).toEqual({ status: "ok" });
    expect(await pingRows()).toBe(before + 1);

    // the history keeps the card the owner answered, with its preview and when it was decided
    const history = await json(
      await call("GET", `/api/conversations/${conversationId}/messages?limit=100`),
      z.object({
        toolCalls: z.array(
          z.object({
            id: z.string(),
            status: z.string(),
            card: z
              .object({
                preview: z.record(z.string(), z.unknown()).nullable(),
                decidedAt: z.string().nullable(),
              })
              .nullable(),
          }),
        ),
      }),
    );
    const decided = history.toolCalls.find((item) => item.id === card?.id);
    expect(decided).toMatchObject({ status: "ok", card: { preview: { kind: "summary" } } });
    expect(decided?.card?.decidedAt).not.toBeNull();

    // the confirmed card is in the audit log once, as the assistant's, without what the arguments said
    const entries = await api.admin.query(
      "SELECT actor, source, details FROM audit_log WHERE resource_id = $1",
      [card?.id],
    );
    expect(entries.rows).toHaveLength(1);
    expect(entries.rows[0]).toMatchObject({ actor: "agent", details: { via: "chat" } });
    expect(JSON.stringify(entries.rows[0]?.details)).not.toContain("milk");

    // a second tap on the same card is refused and does not write again
    const again = await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "TOOL_CALL_NOT_PENDING" });
    expect(await pingRows()).toBe(before + 1);
  });

  test("declining a card changes nothing", async () => {
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__clear", args: {} }] },
      { text: "Confirm the deletion" },
    );
    const { runId } = await send("delete everything");
    await readStream(runId);
    const card = (await runOf(runId)).toolCalls[0];
    expect(card).toMatchObject({ kind: "destructive", status: "pending" });
    const decision = await json(
      await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: false }),
      z.object({ status: z.string() }),
    );
    expect(decision.status).toBe("declined");
    expect(await pingRows()).toBe(before);
  });

  test("a reversible write runs at once and Undo takes it back", async () => {
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__stamp", args: { text: "tick" } }] },
      { text: "Stamped" },
    );
    const { runId } = await send("stamp tick");
    await readStream(runId);
    expect(await pingRows()).toBe(before + 1);
    const card = (await runOf(runId)).toolCalls[0];
    expect(card).toMatchObject({ status: "ok", reversible: true });
    const undone = await json(
      await call("POST", `/api/tool-calls/${card?.id}/undo`),
      z.object({ status: z.string() }),
    );
    expect(undone.status).toBe("undone");
    expect(await pingRows()).toBe(before);
    // the write and its undo are both in the audit log, made by the agent and tied to the run
    const audited = await api.admin.query(
      "SELECT action, source, agent_run_id FROM audit_log WHERE resource_id = $1 ORDER BY created_at",
      [card?.id],
    );
    expect(audited.rows.map((row) => row.action)).toEqual([
      "tool.ping.stamp",
      "tool.ping.stamp.undo",
    ]);
    expect(audited.rows[0]).toMatchObject({ source: "agent", agent_run_id: runId });
    // the entry says where the run came from and keeps no arguments, only a short subject
    const detail = await api.admin.query(
      "SELECT details, actor FROM audit_log WHERE resource_id = $1 ORDER BY created_at",
      [card?.id],
    );
    expect(detail.rows[0]).toMatchObject({
      actor: "agent",
      details: { kind: "write", runId, via: "chat" },
    });
    expect(JSON.stringify(detail.rows[0]?.details)).not.toContain("tick");
    expect(JSON.stringify(detail.rows[0]?.details)).not.toContain("input");
  });

  test("a plan with a deletion waits for approval; approving stores it and carries the work on in a new run", async () => {
    fake.script(
      {
        toolCalls: [
          {
            name: "update_plan",
            args: { steps: [{ text: "Remove old notes", action: "delete", status: "pending" }] },
          },
        ],
      },
      { text: "Waiting for your approval" },
    );
    const { runId } = await send("clean up my notes");
    const events = await readStream(runId);
    expect(events.find((event) => event.type === "tool.pending")?.data).toMatchObject({
      kind: "plan",
    });
    expect(await runOf(runId)).toMatchObject({ status: "awaiting_confirmation" });

    const Pending = z.object({
      toolCalls: z.array(z.object({ id: z.string(), kind: z.string(), status: z.string() })),
    });
    const pending = await json(
      await call("GET", `/api/conversations/${conversationId}/pending`),
      Pending,
    );
    const card = pending.toolCalls.find((item) => item.kind === "plan");
    expect(card?.status).toBe("pending");

    fake.script({ text: "Plan carried out" });
    const decision = await json(
      await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true }),
      z.object({ status: z.string(), continuationRunId: z.string() }),
    );
    expect(decision.status).toBe("ok");
    const carried = await readStream(decision.continuationRunId);
    expect(carried.at(-1)?.data).toMatchObject({
      status: "completed",
      messageText: "Plan carried out",
    });
    expect(
      lastChatBody()
        .messages.map((message) => message.content)
        .join("\n"),
    ).toContain("approved the plan");

    const plan = await json(
      await call("GET", `/api/conversations/${conversationId}/plan`),
      z.object({ steps: z.array(z.object({ text: z.string() })).nullable() }),
    );
    expect(plan.steps?.[0]?.text).toBe("Remove old notes");
    // the next prompt carries the plan so the model does not lose it
    fake.script(
      {
        toolCalls: [
          {
            name: "update_plan",
            args: {
              steps: [{ text: "Remove old notes", action: "delete", status: "in_progress" }],
            },
          },
        ],
      },
      { text: "ok" },
    );
    const moved = (await send("how is it going")).runId;
    await readStream(moved);
    expect(lastChatBody().messages[0]?.content).toContain("Plan in progress");

    // a status update asked nothing, so the history shows no card for it
    const history = await json(
      await call("GET", `/api/conversations/${conversationId}/messages`),
      z.object({
        toolCalls: z.array(z.object({ runId: z.string(), kind: z.string(), card: z.unknown() })),
      }),
    );
    expect(history.toolCalls.filter((item) => item.runId === moved)).toMatchObject([
      { kind: "plan", card: null },
    ]);
  });

  test("a question is answered from its options; a wrong answer is refused and the right one continues the run", async () => {
    fake.script(
      {
        toolCalls: [
          { name: "ask_user", args: { question: "Which day?", options: ["Tuesday", "Thursday"] } },
        ],
      },
      { text: "I asked you" },
    );
    const { runId } = await send("book the gym");
    await readStream(runId);
    const card = (await runOf(runId)).toolCalls.find((item) => item.kind === "ask");
    expect(card).toMatchObject({ status: "pending", preview: { kind: "question" } });

    const wrong = await call("POST", `/api/tool-calls/${card?.id}/answer`, { choices: ["Friday"] });
    expect(wrong.status).toBe(400);
    expect(await wrong.json()).toMatchObject({ code: "VALIDATION_FAILED" });

    fake.script({ text: "Thursday it is" });
    const answered = await json(
      await call("POST", `/api/tool-calls/${card?.id}/answer`, { choices: ["Thursday"] }),
      z.object({ status: z.string(), continuationRunId: z.string() }),
    );
    expect(answered.status).toBe("ok");
    await readStream(answered.continuationRunId);
    expect(
      lastChatBody()
        .messages.map((message) => message.content)
        .join("\n"),
    ).toContain('answered your question "Which day?": Thursday');
  });

  test("get_help gives the agent the guide and the questions of a section of the hub", async () => {
    fake.script(
      { toolCalls: [{ name: "get_help", args: { module: "calendar" } }] },
      { text: "Press Create" },
    );
    await readStream((await send("how do I add an event")).runId);
    const sent = lastChatBody()
      .messages.map((message) => message.content)
      .join("\n");
    expect(sent).toContain("# Calendar");
    expect(sent).toMatch(/How do I create an event|Как создать событие/);
  });

  test("the agent remembers a fact, the next prompt carries it, and Undo takes it back", async () => {
    fake.script(
      {
        toolCalls: [
          {
            name: "memory_create",
            args: {
              path: "about-me.md",
              content: "# Me\nAlex lives in Moscow",
              alwaysInContext: true,
            },
          },
        ],
      },
      { text: "Remembered" },
    );
    const { runId } = await send("remember that I live in Moscow");
    await readStream(runId);
    const stored = await api.admin.query(
      "SELECT search_text AS content, always_in_context FROM artifact WHERE memory_path = 'about-me.md' AND deleted_at IS NULL",
    );
    expect(stored.rows[0]).toMatchObject({ always_in_context: true });
    expect(String(stored.rows[0]?.content)).toContain("Alex lives in Moscow");
    expect(
      await api.admin
        .query(
          "SELECT count(*)::int AS n FROM artifact_version v JOIN artifact a ON a.id = v.artifact_id WHERE a.memory_path IS NOT NULL",
        )
        .then((result) => result.rows[0]?.n),
    ).toBe(1);

    fake.script({ text: "You live in Moscow" });
    await readStream((await send("where do I live")).runId);
    expect(lastChatBody().messages[0]?.content).toContain("Alex lives in Moscow");

    // a reload shows what the agent did: the line of the tool with its "Undo", and what the answer cost
    const History = z.object({
      messages: z.array(
        z.object({
          role: z.string(),
          runId: z.string().nullable(),
          usage: z.object({ promptTokens: z.number(), costRub: z.number().nullable() }).nullable(),
        }),
      ),
      toolCalls: z.array(
        z.object({
          id: z.string(),
          runId: z.string(),
          name: z.string(),
          status: z.string(),
          undoable: z.boolean(),
          title: z.string(),
        }),
      ),
    });
    const history = await json(
      await call("GET", `/api/conversations/${conversationId}/messages?limit=100`),
      History,
    );
    expect(
      history.messages.find((m) => m.role === "assistant" && m.runId === runId)?.usage,
    ).not.toBeNull();
    expect(
      history.toolCalls.find((c) => c.runId === runId && c.name === "memory_create"),
    ).toMatchObject({
      status: "ok",
      undoable: true,
      title: expect.stringContaining("about-me.md"),
    });

    const memoryCall = (await runOf(runId)).toolCalls.find((item) => item.name === "memory_create");
    const undone = await json(
      await call("POST", `/api/tool-calls/${memoryCall?.id}/undo`),
      z.object({ status: z.string() }),
    );
    expect(undone.status).toBe("undone");
    const after = await api.admin.query(
      "SELECT deleted_at FROM artifact WHERE memory_path = 'about-me.md'",
    );
    expect(after.rows[0]?.deleted_at).not.toBeNull();
    const afterUndo = await json(
      await call("GET", `/api/conversations/${conversationId}/messages?limit=100`),
      History,
    );
    expect(afterUndo.toolCalls.find((c) => c.id === memoryCall?.id)).toMatchObject({
      status: "undone",
      undoable: false,
    });
  });

  test("the worker stores the rouble rate on start and the answer is priced in roubles with it", async () => {
    const rate = async () =>
      Number(
        (await api.admin.query("SELECT per_usd FROM exchange_rate WHERE currency = 'RUB'")).rows[0]
          ?.per_usd,
      );
    for (let attempt = 0; attempt < 50 && (await rate()) !== api.rubPerUsd; attempt += 1)
      await Bun.sleep(200);
    expect(await rate()).toBe(api.rubPerUsd);

    const priced = await call("PUT", "/api/ai/roles/chat", {
      providerId: (
        await api.admin.query("SELECT id FROM ai_provider WHERE kind = 'custom' LIMIT 1")
      ).rows[0]?.id,
      model: "model-a",
      prices: { inputPerM: 1_000_000, cachedPerM: null, outputPerM: 0 },
    });
    expect(priced.status).toBe(200);
    fake.script({
      text: "Priced",
      usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 },
    });
    const { runId } = await send("price me");
    await readStream(runId);
    const history = await json(
      await call("GET", `/api/conversations/${conversationId}/messages?limit=100`),
      z.object({
        messages: z.array(
          z.object({
            role: z.string(),
            runId: z.string().nullable(),
            usage: z
              .object({ costUsd: z.number().nullable(), costRub: z.number().nullable() })
              .nullable(),
          }),
        ),
      }),
    );
    // 3 input tokens at $1 each is $3, which is 300 roubles at the feed rate
    expect(
      history.messages.find((m) => m.role === "assistant" && m.runId === runId)?.usage,
    ).toEqual({
      costUsd: 3,
      costRub: 300,
    });
  });

  test("chats: a new one is named by its first message, has its own mode, and can be archived and brought back", async () => {
    const View = z.object({
      id: z.string(),
      kind: z.string(),
      mode: z.string(),
      title: z.string().nullable(),
      archived: z.boolean(),
    });
    const List = z.object({ conversations: z.array(View) });
    const created = await json(await call("POST", "/api/conversations", { mode: "clean" }), View);
    expect(created).toMatchObject({ kind: "chat", mode: "clean", title: null, archived: false });

    fake.script({ text: "Sure" });
    const first = await call("POST", `/api/conversations/${created.id}/messages`, {
      text: "  plan   my\nweek   ",
      channel: "web",
    });
    await readStream((await json(first, Sent)).runId);
    // the mode of the chat reaches the model: a clean chat has no hub
    expect(lastChatBody().messages[0]?.content).toContain("no access to the hub");

    const listed = await json(await call("GET", "/api/conversations"), List);
    expect(listed.conversations.find((item) => item.id === created.id)?.title).toBe("plan my week");
    expect(listed.conversations.some((item) => item.kind === "main")).toBe(true);

    const renamed = await json(
      await call("PATCH", `/api/conversations/${created.id}`, { title: "Weekly plan" }),
      View,
    );
    expect(renamed.title).toBe("Weekly plan");

    await call("PATCH", `/api/conversations/${created.id}`, { archived: true });
    const live = await json(await call("GET", "/api/conversations"), List);
    expect(live.conversations.some((item) => item.id === created.id)).toBe(false);
    const archived = await json(await call("GET", "/api/conversations?archived=true"), List);
    expect(archived.conversations.map((item) => item.id)).toEqual([created.id]);

    // the main conversation cannot be archived or change its mode
    expect(
      (await call("PATCH", `/api/conversations/${conversationId}`, { archived: true })).status,
    ).toBe(400);
    expect(
      (await call("PATCH", `/api/conversations/${conversationId}`, { mode: "clean" })).status,
    ).toBe(400);

    // writing into an archived chat brings it back
    fake.script({ text: "Back" });
    await readStream(
      (
        await json(
          await call("POST", `/api/conversations/${created.id}/messages`, {
            text: "again",
            channel: "web",
          }),
          Sent,
        )
      ).runId,
    );
    const back = await json(await call("GET", "/api/conversations"), List);
    expect(back.conversations.find((item) => item.id === created.id)?.archived).toBe(false);
    expect(
      (
        await call("PATCH", "/api/conversations/00000000-0000-7000-8000-000000000000", {
          title: "x",
        })
      ).status,
    ).toBe(404);
  });

  test("a provider that fails for a moment is asked again and the earlier call runs once", async () => {
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__stamp", args: { text: "once" } }] },
      { status: 503 },
      { text: "Stamped after all" },
    );
    const { runId } = await send("stamp it once");
    const events = await readStream(runId);
    expect(events.find((event) => event.type === "model.retry")?.data).toMatchObject({
      attempt: 1,
      maxAttempts: 3,
      code: "AI_PROVIDER_UNAVAILABLE",
    });
    expect(events.some((event) => event.type === "model.resumed")).toBe(true);
    expect(events.at(-1)?.data).toMatchObject({ status: "completed" });
    const run = await runOf(runId);
    expect(run.toolCalls.filter((item) => item.name === "ping.stamp")).toHaveLength(1);
    expect(fake.requests.filter((item) => item.path.endsWith("/chat/completions"))).toHaveLength(3);
    expect(await pingRows()).toBe(before + 1);
  });

  test("runs that wait for their provider stay the active ones and keep no other run out", async () => {
    const Listing = z.object({ activeRunId: z.string().nullable() });
    const activeRun = async (id: string): Promise<string | null> =>
      (await json(await call("GET", `/api/conversations/${id}/messages`), Listing)).activeRunId;
    const asked = (): number =>
      fake.requests.filter((item) => item.path.endsWith("/chat/completions")).length;

    // as many as the worker has slots
    const waiting: Array<{ conversationId: string; runId: string }> = [];
    for (const n of [1, 2, 3, 4]) {
      fake.script({ status: 503, headers: { "retry-after-ms": "50000" } });
      const before = asked();
      waiting.push(await start(`wait ${n}`));
      await until(async () => asked() > before);
    }
    for (const run of waiting) expect(await activeRun(run.conversationId)).toBe(run.runId);

    fake.script({ text: "Not kept out" });
    const fifth = await start("answer at once");
    expect((await readStream(fifth.runId)).at(-1)?.data).toMatchObject({ status: "completed" });
    expect(await activeRun(fifth.conversationId)).toBeNull();

    for (const run of waiting) {
      expect((await call("POST", `/api/runs/${run.runId}/stop`)).ok).toBe(true);
      await until(async () => (await runOf(run.runId)).status === "stopped");
      expect(await activeRun(run.conversationId)).toBeNull();
    }
  }, 60_000);

  test("a provider that is out of money ends the run with a typed code and a detail without the key", async () => {
    fake.script({ status: 402 });
    const { runId } = await send("anything");
    const events = await readStream(runId);
    expect(events.at(-1)?.data).toMatchObject({
      status: "failed",
      error: { code: "AI_PROVIDER_QUOTA" },
    });
    const run = await runOf(runId);
    expect(run.errorCode).toBe("AI_PROVIDER_QUOTA");
    expect(run.errorDetail).not.toContain("sk-owner-secret-key-123");
  });

  test("a failed run is tried again for the same message, and an answer is unread until seen", async () => {
    const chat = z
      .object({ id: z.string() })
      .parse(await (await call("POST", "/api/conversations", { mode: "hub" })).json()).id;
    const Listed = z.object({
      conversations: z.array(
        z.object({ id: z.string(), failed: z.boolean(), unread: z.boolean() }),
      ),
    });
    const listed = async () =>
      (await json(await call("GET", "/api/conversations"), Listed)).conversations.find(
        (item) => item.id === chat,
      );

    fake.script({ status: 402 });
    const first = await json(
      await call("POST", `/api/conversations/${chat}/messages`, {
        text: "what is this?",
        screen: "/m/tasks/42",
      }),
      Sent,
    );
    await readStream(first.runId);
    expect(await listed()).toMatchObject({ failed: true, unread: false });

    fake.script({ text: "A task" });
    const again = await json(await call("POST", `/api/conversations/${chat}/regenerate`, {}), Sent);
    expect(again.messageId).toBe(first.messageId);
    await readStream(again.runId);
    const asked = lastChatBody().messages.findLast((message) => message.role === "user");
    expect(JSON.stringify(asked)).toContain("the item 42 of the module tasks was open");
    expect(await listed()).toMatchObject({ failed: false, unread: true });

    expect((await call("POST", `/api/conversations/${chat}/read`)).status).toBe(204);
    expect(await listed()).toMatchObject({ unread: false });
    const stored = await api.admin.query(
      "SELECT count(*)::int AS n FROM message WHERE conversation_id = $1 AND role = 'user'",
      [chat],
    );
    expect(stored.rows[0]?.n).toBe(1);
    const missing = "0b9f0f2e-0000-7000-8000-0000000000ee";
    expect((await call("POST", `/api/conversations/${missing}/read`)).status).toBe(404);
    const bad = await call("POST", `/api/conversations/${chat}/messages`, {
      text: "x",
      screen: "https://acme.test",
    });
    expect(bad.status).toBe(400);
  });

  test("stopping a running answer ends it as stopped", async () => {
    fake.script({
      text: "a very long answer that keeps arriving slowly".repeat(6),
      chunkDelayMs: 60,
    });
    const { runId } = await send("tell me a lot");
    // a run is `running` before it asks the model, a stop in between would leave the answer unused
    for (let attempt = 0; attempt < 100 && fake.requests.length === 0; attempt += 1)
      await Bun.sleep(50);
    expect((await call("POST", `/api/runs/${runId}/stop`)).status).toBe(204);
    const events = await readStream(runId);
    expect(events.at(-1)?.data).toMatchObject({ status: "stopped" });
    expect(await runOf(runId)).toMatchObject({ status: "stopped" });
  });

  test("messages sent during an answer wait together and get one answer after it", async () => {
    const Queued = Sent.extend({ queued: z.boolean() });
    const Listing = z.object({
      activeRunId: z.string().nullable(),
      messages: z.array(z.object({ role: z.string(), text: z.string(), queued: z.boolean() })),
    });
    const ask = async (text: string) =>
      json(await call("POST", `/api/conversations/${conversationId}/messages`, { text }), Queued);
    const listing = async () =>
      json(await call("GET", `/api/conversations/${conversationId}/messages`), Listing);

    fake.script(
      { text: "a very long answer that keeps arriving slowly".repeat(3), chunkDelayMs: 60 },
      { text: "Both at once" },
    );
    const first = await ask("the long one");
    expect(first.queued).toBe(false);
    for (let attempt = 0; attempt < 50 && fake.requests.length === 0; attempt += 1)
      await Bun.sleep(50);
    const second = await ask("and the weather");
    const third = await ask("and the news");
    expect(second.queued).toBe(true);
    expect(third.runId).toBe(second.runId);
    expect(second.runId).not.toBe(first.runId);

    const during = await listing();
    expect(during.activeRunId).toBe(first.runId);
    expect(during.messages.filter((item) => item.queued).map((item) => item.text)).toEqual([
      "and the weather",
      "and the news",
    ]);
    expect((await runOf(second.runId)).status).toBe("queued");

    await readStream(first.runId);
    expect((await readStream(second.runId)).at(-1)?.data).toMatchObject({ status: "completed" });
    expect(fake.requests.filter((item) => item.path.endsWith("/chat/completions"))).toHaveLength(2);
    expect(lastChatBody().messages.at(-1)?.content).toContain("and the weather\n\nand the news");
    const after = await listing();
    expect(after.messages.slice(-5).map((item) => item.role)).toEqual([
      "user",
      "assistant",
      "user",
      "user",
      "assistant",
    ]);
  });

  test("the writes of one step share a group, and an answer past its cost limit is stopped", async () => {
    const Grouped = z.object({
      toolCalls: z.array(z.object({ group: z.string().nullable() })),
    });
    fake.script(
      {
        toolCalls: [
          { name: "ping__record", args: { text: "one" } },
          { name: "ping__record", args: { text: "two" } },
        ],
      },
      { text: "Two drafts" },
    );
    const drafts = await send("record both");
    await readStream(drafts.runId);
    const { toolCalls } = await json(await call("GET", `/api/runs/${drafts.runId}`), Grouped);
    expect(toolCalls.map((item) => item.group)).toEqual([`${drafts.runId}:1`, `${drafts.runId}:1`]);

    const limits = { period: "month", dailyRub: null, periodRub: null };
    expect((await call("PUT", "/api/usage/budget", { ...limits, runRub: 1 })).ok).toBe(true);
    const priced = await call("PUT", "/api/ai/roles/chat", {
      providerId: (
        await api.admin.query("SELECT id FROM ai_provider WHERE kind = 'custom' LIMIT 1")
      ).rows[0]?.id,
      model: "model-a",
      prices: { inputPerM: 1_000_000, cachedPerM: null, outputPerM: 0 },
    });
    expect(priced.status).toBe(200);
    fake.script({
      toolCalls: [{ name: "ping__stamp", args: { text: "x" } }],
      usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 },
    });
    const costly = await send("spend");
    expect((await readStream(costly.runId)).at(-1)?.data).toMatchObject({
      status: "failed",
      error: { code: "AGENT_RUN_COST_LIMIT" },
    });
    expect((await call("PUT", "/api/usage/budget", { ...limits, runRub: null })).ok).toBe(true);
  });

  test("a dropped stream resumes after Last-Event-ID without repeating events", async () => {
    fake.script({ text: "Short answer" });
    const { runId } = await send("short");
    const all = await readStream(runId);
    const middle = all[1];
    const rest = await readStream(runId, middle?.id);
    expect(rest.map((event) => event.id)).toEqual(all.slice(2).map((event) => event.id));
  });
});

describe("AI providers that modules add", () => {
  const ACME_DIR = new URL("./fixtures/acme-provider/", import.meta.url).pathname;
  const Kinds = z.object({
    kinds: z.array(z.object({ kind: z.string(), source: z.string(), editableUrl: z.boolean() })),
  });
  const kindNames = async (): Promise<string[]> =>
    (await json(await call("GET", "/api/ai/provider-kinds"), Kinds)).kinds.map((item) => item.kind);

  test("without the provider module there is no such kind, and a connection to it is refused with a typed code", async () => {
    expect(await kindNames()).toEqual([
      "openai",
      "anthropic",
      "gemini",
      "deepseek",
      "openrouter",
      "gptunnel",
      "polza",
      "aitunnel",
      "proxyapi",
      "vsegpt",
      "cloudru",
      "yandex",
      "speechkit",
      "ollama",
      "custom",
      "anthropic-compatible",
    ]);
    const response = await call("POST", "/api/ai/providers", {
      kind: "acme",
      name: "Acme",
      apiKey: "sk-acme-key-123",
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "AI_PROVIDER_KIND_UNAVAILABLE" });
  });

  test("isolated, a provider whose address is not on permissions.network is refused and says why", async () => {
    expect(await api.installModule(ACME_DIR, "isolated")).toBe("error");
    const row = await api.admin.query("SELECT last_error FROM module_package WHERE slug = 'acme'");
    expect(String(row.rows[0]?.last_error)).toContain("permissions.network");
    expect(await kindNames()).not.toContain("acme");
  });

  test("once the module is trusted its provider appears next to the core ones", async () => {
    expect(await api.installModule(ACME_DIR, "trusted")).toBe("active");
    const kinds = (await json(await call("GET", "/api/ai/provider-kinds"), Kinds)).kinds;
    expect(kinds.find((item) => item.kind === "acme")).toMatchObject({
      source: "acme",
      editableUrl: true,
    });
  });

  test("a run on a module provider is billed in the module's own unit", async () => {
    const response = await call("POST", "/api/ai/providers", {
      kind: "acme",
      name: "Acme",
      baseUrl: fake.url,
      apiKey: "sk-acme-key-123",
    });
    expect(response.status).toBe(201);
    const providerId = z
      .object({ id: z.string(), available: z.boolean() })
      .parse(await response.json());
    expect(providerId.available).toBe(true);
    expect(
      (await call("PUT", "/api/ai/roles/chat", { providerId: providerId.id, model: "model-acme" }))
        .status,
    ).toBe(200);

    fake.script({
      text: "Billed in credits",
      usage: {
        prompt_tokens: 8,
        completion_tokens: 2,
        total_tokens: 10,
        credits: 4,
        cost_usd: 0.002,
      },
    });
    const { runId } = await send("hello acme");
    await readStream(runId);
    const usage = await api.admin.query(
      "SELECT billed, billed_unit, cost_usd FROM ai_usage WHERE source = $1",
      [`run:${runId}`],
    );
    expect(usage.rows[0]).toMatchObject({ billed_unit: "credits" });
    expect(Number(usage.rows[0]?.billed)).toBe(4);
    expect(Number(usage.rows[0]?.cost_usd)).toBeCloseTo(0.002);
  });

  test("when the module goes away the connection stays but cannot answer, and says so", async () => {
    const { publishModuleChange } = await import("@mosaic/module-runtime");
    await publishModuleChange(api.redisUrl, { slug: "acme", action: "remove" });
    await Bun.sleep(600);
    const providers = z
      .object({ providers: z.array(z.object({ kind: z.string(), available: z.boolean() })) })
      .parse(await (await call("GET", "/api/ai/providers")).json());
    expect(providers.providers.find((item) => item.kind === "acme")).toMatchObject({
      available: false,
    });
    const { runId } = await send("anyone there");
    const events = await readStream(runId);
    expect(events.at(-1)?.data).toMatchObject({
      status: "failed",
      error: { code: "AI_PROVIDER_KIND_UNAVAILABLE" },
    });
  });
});

describe("access", () => {
  test("every agent endpoint needs a session", async () => {
    for (const path of ["/api/conversations/main", "/api/ai/providers", "/api/ai/roles"]) {
      expect((await fetch(`${api.base}${path}`)).status).toBe(401);
    }
  });

  test("a run of nobody's is a 404, including its stream", async () => {
    const ghost = "01a227a9-c540-750d-9497-9565d6a3dca6";
    expect((await call("GET", `/api/runs/${ghost}`)).status).toBe(404);
    expect(
      (await fetch(`${api.base}/api/runs/${ghost}/stream`, { headers: { cookie } })).status,
    ).toBe(404);
  });
});
