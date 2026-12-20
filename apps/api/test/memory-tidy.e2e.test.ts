import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { createScopedClient } from "@mosaic/core";
import { schedule } from "@mosaic/scheduler";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, wait, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const ZONE = "Europe/Moscow";
const Id = z.object({ id: z.uuid() });
const Pending = z.object({
  toolCalls: z.array(z.object({ id: z.uuid(), name: z.string(), status: z.string() })),
});
const Change = z.object({
  path: z.string(),
  state: z.string(),
  before: z.string(),
  after: z.string(),
});
const File = z.object({ content: z.string() });
const Conversation = z.object({ id: z.uuid(), pinned: z.boolean(), updatedAt: z.string() });
const Conversations = z.object({ conversations: z.array(Conversation) });

const BEFORE = "Lives in Acme City\nLives in Acme City\n";
const AFTER = "Lives in Acme City\n";

let api: ApiHarness;
let fake: FakeOpenAi;
let prisma: ReturnType<typeof createScopedClient>;
let cookie = "";
let userId = "";

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  prisma = createScopedClient(api.databaseUrl);
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
}, 180_000);

afterAll(async () => {
  await prisma?.$disconnect();
  await api?.stop();
  await fake?.stop();
}, 60_000);

const dueNow = async () => {
  const at = new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONE,
    dateStyle: "short",
    timeStyle: "short",
  })
    .format(new Date())
    .replace(" ", "T");
  await schedule(prisma, {
    userId,
    source: "core",
    key: "memory.tidy",
    at,
    timeZone: ZONE,
    rrule: "FREQ=DAILY",
    title: "Memory tidy",
  });
  await api.admin.query(
    "UPDATE scheduled_fire SET paused_at = NULL WHERE source = 'core' AND key = 'memory.tidy'",
  );
};
const runs = async () =>
  (
    await api.admin.query(
      "SELECT status, reason FROM automation_run WHERE source = 'core' AND key = 'memory.tidy' AND finished_at IS NOT NULL ORDER BY created_at",
    )
  ).rows;
const runNumber = (count: number) =>
  wait(async () => {
    const found = await runs();
    return found.length >= count ? found[count - 1] : undefined;
  }, `tidy run ${count}`);

describe("the nightly tidying of the memory", () => {
  test("is off until switched on, and without AI is only noted as skipped", async () => {
    const row = await wait(async () => {
      const found = await api.admin.query(
        "SELECT paused_at FROM scheduled_fire WHERE source = 'core' AND key = 'memory.tidy'",
      );
      return found.rows[0];
    }, "the schedule row");
    expect(row.paused_at).not.toBeNull();
    await call("PUT", "/memory/file", { path: "about-me.md", content: BEFORE });
    await dueNow();
    expect(await runNumber(1)).toEqual({ status: "skipped", reason: "ai_unavailable" });
    expect(fake.requests).toHaveLength(0);
  });

  test("proposes cards, writes only after a yes and counts what the model cost", async () => {
    const provider = Id.parse(
      await (
        await call("POST", "/ai/providers", {
          kind: "custom",
          name: "Acme AI",
          baseUrl: fake.url,
          apiKey: "sk-test-key-000000",
        })
      ).json(),
    );
    fake.route("/models", { data: [{ id: "model-a" }] });
    for (const role of ["chat", "fast"])
      await call("PUT", `/ai/roles/${role}`, { providerId: provider.id, model: "model-a" });
    fake.script({
      text: JSON.stringify({
        changes: [{ action: "rewrite", path: "about-me.md", content: AFTER, reason: "said twice" }],
      }),
    });
    await dueNow();
    expect(await runNumber(2)).toEqual({ status: "completed", reason: null });

    const main = Id.parse(await (await call("GET", "/conversations/main")).json());
    const waiting = Pending.parse(
      await (await call("GET", `/conversations/${main.id}/pending`)).json(),
    ).toolCalls;
    expect(waiting).toMatchObject([{ name: "memory_write", status: "pending" }]);
    const id = waiting[0]?.id ?? "";
    expect(Change.parse(await (await call("GET", `/memory/changes/${id}`)).json())).toMatchObject({
      state: "proposed",
      before: BEFORE,
      after: AFTER,
    });
    const file = async () =>
      File.parse(await (await call("GET", "/memory/file?path=about-me.md")).json()).content;
    expect(await file()).toBe(BEFORE);

    // a second night asks nothing while the card waits
    await dueNow();
    expect(await runNumber(3)).toEqual({ status: "completed", reason: null });
    expect(fake.requests.filter((request) => request.method === "POST")).toHaveLength(1);

    expect((await call("POST", `/tool-calls/${id}/decision`, { approve: true })).status).toBe(200);
    expect(await file()).toBe(AFTER);
    expect(Change.parse(await (await call("GET", `/memory/changes/${id}`)).json())).toMatchObject({
      state: "done",
      before: BEFORE,
      after: AFTER,
    });
    const spent = await api.admin.query(
      "SELECT 1 FROM ai_usage WHERE source = 'automation:memory.tidy'",
    );
    expect(spent.rows).toHaveLength(1);
    const audited = await api.admin.query(
      "SELECT action FROM audit_log WHERE action IN ('automation.run', 'tool.memory_write')",
    );
    expect(audited.rows.map((entry) => entry.action)).toContain("tool.memory_write");
    expect(audited.rows.map((entry) => entry.action)).toContain("automation.run");
  });

  test("a yes to a proposal over a file that changed since writes nothing", async () => {
    await call("PUT", "/memory/file", { path: "trip.md", content: "Trip in May 2020" });
    fake.script({
      text: JSON.stringify({ changes: [{ action: "delete", path: "trip.md", reason: "over" }] }),
    });
    await dueNow();
    await runNumber(4);
    const main = Id.parse(await (await call("GET", "/conversations/main")).json());
    const [waiting] = Pending.parse(
      await (await call("GET", `/conversations/${main.id}/pending`)).json(),
    ).toolCalls;
    await call("PUT", "/memory/file", { path: "trip.md", content: "Trip in May 2027" });
    await call("POST", `/tool-calls/${waiting?.id}/decision`, { approve: true });
    const kept = await call("GET", "/memory/file?path=trip.md");
    expect(File.parse(await kept.json()).content).toBe("Trip in May 2027");
  });
});

describe("a pinned chat", () => {
  test("stays on top without counting as activity; the main one cannot be pinned", async () => {
    const make = async (title: string) =>
      Conversation.parse(await (await call("POST", "/conversations", { title })).json());
    const old = await make("Old");
    await make("New");
    const pinned = Conversation.parse(
      await (await call("PATCH", `/conversations/${old.id}`, { pinned: true })).json(),
    );
    expect(pinned).toMatchObject({ pinned: true, updatedAt: old.updatedAt });
    const listed = Conversations.parse(await (await call("GET", "/conversations")).json());
    expect(listed.conversations[0]?.id).toBe(old.id);
    const main = Id.parse(await (await call("GET", "/conversations/main")).json());
    expect((await call("PATCH", `/conversations/${main.id}`, { pinned: true })).status).toBe(400);
  });
});
