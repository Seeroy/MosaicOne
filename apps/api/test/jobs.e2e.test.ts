import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { TelegramDeliveryService } from "../src/telegram/delivery.service.ts";
import { type ApiHarness, startApi, apiCall, json, signIn } from "./harness.ts";

// a run waits for the poller, up to two seconds, and some tests wait for three in a row
setDefaultTimeout(30_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let mainConversationId = "";

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  mainConversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/api/conversations/main")).json()).id;
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

const call = apiCall(
  () => api.base,
  () => cookie,
);

const Job = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(["active", "paused"]),
  pauseReason: z.string().nullable(),
  consecutiveFailures: z.number(),
  nextRunAt: z.string().nullable(),
  runBudgetRub: z.number().nullable(),
  monthBudgetRub: z.number().nullable(),
  adjustments: z.string(),
});
const Run = z.object({
  id: z.string(),
  status: z.string(),
  reason: z.string().nullable(),
  trigger: z.string(),
  costRub: z.number().nullable(),
  errorCode: z.string().nullable(),
  result: z.string(),
  drafts: z.number(),
  steps: z.number(),
});
const RunDetail = Run.extend({
  toolCalls: z.array(z.object({ name: z.string(), status: z.string() })),
});

const newJob = (overrides: Record<string, unknown> = {}) => ({
  title: "Habr digest",
  instruction: "Find new Habr articles about AI and send the best five with links.",
  rrule: "FREQ=DAILY",
  time: "09:00",
  timeZone: "Europe/Moscow",
  ...overrides,
});

async function createJob(overrides: Record<string, unknown> = {}) {
  const response = await call("POST", "/api/jobs", newJob(overrides));
  expect(response.status).toBe(201);
  return json(response, Job);
}

async function waitFor<T>(
  what: string,
  read: () => Promise<T | null | undefined | false>,
  timeoutMs = 15_000,
): Promise<T> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > until) throw new Error(`timed out waiting for ${what}`);
    await Bun.sleep(150);
  }
}

const runsOf = async (jobId: string) =>
  (await json(await call("GET", `/api/jobs/${jobId}/runs`), z.object({ runs: z.array(Run) }))).runs;

/** The newest run once it has left the queue and finished (or been skipped) */
const settledRun = (jobId: string, count = 1) =>
  waitFor(`a settled run of ${jobId}`, async () => {
    const runs = await runsOf(jobId);
    const done = runs.filter((run) => run.status !== "queued" && run.status !== "running");
    return done.length >= count && runs.length === done.length ? runs[0] : null;
  });

/** What the owner was told about one job, oldest first */
const notifications = async (jobId: string) =>
  (
    await api.admin.query(
      "SELECT title, body FROM notification WHERE source = 'job' AND ref->>'jobId' = $1 ORDER BY created_at",
      [jobId],
    )
  ).rows;

const stamps = async (): Promise<number> =>
  Number(
    (await api.admin.query("SELECT count(*)::int AS n FROM mod_ping.ping_log")).rows[0]?.n ?? 0,
  );

const History = z.object({
  messages: z.array(
    z.object({
      channel: z.string(),
      text: z.string(),
      runId: z.string().nullable(),
      job: z.object({ jobId: z.string(), jobRunId: z.string() }).nullable(),
    }),
  ),
  toolCalls: z.array(z.object({ id: z.string(), runId: z.string(), view: z.unknown() })),
});

const jobMessages = async () =>
  (
    await json(await call("GET", `/api/conversations/${mainConversationId}/messages`), History)
  ).messages.filter((message) => message.channel === "job");

describe("creating and validating", () => {
  test("a job is created, scheduled by the core and audited", async () => {
    const job = await createJob();
    expect(job).toMatchObject({ status: "active", runBudgetRub: 20, monthBudgetRub: 500 });
    expect(job.nextRunAt).not.toBeNull();
    const fire = await api.admin.query(
      "SELECT rrule, time_zone, paused_at FROM scheduled_fire WHERE source = 'job' AND key = $1",
      [job.id],
    );
    expect(fire.rows[0]).toMatchObject({ rrule: "FREQ=DAILY", time_zone: "Europe/Moscow" });
    expect(fire.rows[0]?.paused_at).toBeNull();

    // the audit row is written after the answer has gone
    const audited = () =>
      api.admin.query("SELECT resource_id FROM audit_log WHERE action = 'job.create'");
    let audit = await audited();
    for (let attempt = 0; attempt < 50 && audit.rows.length === 0; attempt += 1) {
      await Bun.sleep(20);
      audit = await audited();
    }
    expect(audit.rows[0]?.resource_id).toBe(job.id);

    // the registry of automations lists the rows of modules and the core, not the agent's jobs
    const automations = await json(
      await call("GET", "/api/automations"),
      z.object({ automations: z.array(z.object({ source: z.string() })) }),
    );
    expect(automations.automations.map((row) => row.source)).not.toContain("job");
  });

  test("a rule the scheduler cannot honour is a field error, not a silent other schedule", async () => {
    const response = await call("POST", "/api/jobs", newJob({ rrule: "FREQ=HOURLY" }));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      code: "VALIDATION_FAILED",
      errors: [{ path: "rrule" }],
    });
    expect((await call("POST", "/api/jobs", newJob({ time: "25:00" }))).status).toBe(400);
    expect((await call("POST", "/api/jobs", newJob({ timeZone: "Mars/Base" }))).status).toBe(400);
  });

  test("a weekly rule first fires on a day that fits it", async () => {
    const job = await createJob({ title: "Mondays", rrule: "FREQ=WEEKLY;BYDAY=MO" });
    const fire = await api.admin.query(
      "SELECT extract(isodow FROM fire_at AT TIME ZONE 'Europe/Moscow')::int AS dow FROM scheduled_fire WHERE key = $1",
      [job.id],
    );
    expect(fire.rows[0]?.dow).toBe(1);
  });

  test("another owner's id is a plain 404", async () => {
    expect((await call("GET", "/api/jobs/019d0000-0000-7000-8000-000000000000")).status).toBe(404);
  });
});

const dayFromNow = (days: number): string =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

describe("a pause until a day", () => {
  test("holds the job until that day, when the worker switches it on again", async () => {
    const job = await createJob({ title: "Dated pause" });
    const until = dayFromNow(5);
    const paused = await call("PATCH", `/api/jobs/${job.id}`, { pausedUntil: until });
    expect(await paused.json()).toMatchObject({
      status: "paused",
      pausedUntil: until,
      nextRunAt: null,
    });
    for (const refused of [{ pausedUntil: dayFromNow(-1) }, { pausedUntil: until, paused: false }])
      expect((await call("PATCH", `/api/jobs/${job.id}`, refused)).status).toBe(400);

    // the day comes: the column is moved into the past instead of waiting for it
    await api.admin.query("UPDATE job SET paused_until = $1 WHERE id = $2", [
      dayFromNow(-1),
      job.id,
    ]);
    let state = await json(await call("GET", `/api/jobs/${job.id}`), Job);
    for (let attempt = 0; attempt < 100 && state.status !== "active"; attempt += 1) {
      await Bun.sleep(100);
      state = await json(await call("GET", `/api/jobs/${job.id}`), Job);
    }
    expect(state.status).toBe("active");
    expect(state.nextRunAt).not.toBeNull();
  });

  test("an open pause drops the date, and switching on drops it too", async () => {
    const job = await createJob({ title: "Re-paused" });
    const patch = async (body: unknown): Promise<unknown> =>
      (await call("PATCH", `/api/jobs/${job.id}`, body)).json();
    await patch({ pausedUntil: dayFromNow(5) });
    expect(await patch({ paused: true })).toMatchObject({ status: "paused", pausedUntil: null });
    await patch({ pausedUntil: dayFromNow(5) });
    expect(await patch({ paused: false })).toMatchObject({ status: "active", pausedUntil: null });
  });
});

describe("failures pause a job", () => {
  test("without a model a run is skipped with a note and counts as no failure", async () => {
    const job = await createJob({ title: "No model" });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    expect(await settledRun(job.id)).toMatchObject({ status: "skipped", reason: "ai_unavailable" });
    expect(await json(await call("GET", `/api/jobs/${job.id}`), Job)).toMatchObject({
      status: "active",
      consecutiveFailures: 0,
    });
    expect((await notifications(job.id)).map((row) => String(row.title))).toEqual([
      "«No model» не запущено: ИИ недоступен",
    ]);
  });

  test("three failed runs in a row pause it, notify the owner, and switching it on clears the count", async () => {
    // a provider that answers every request with an error
    const broken = await json(
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Broken",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-000",
      }),
      z.object({ id: z.string() }),
    );
    await call("PUT", "/api/ai/roles/chat", { providerId: broken.id, model: "model-a" });
    const job = await createJob({ title: "Fragile" });
    for (let count = 1; count <= 3; count += 1) {
      const queued = await call("POST", `/api/jobs/${job.id}/run`);
      expect(queued.status).toBe(202);
      const run = await settledRun(job.id, count);
      expect(run).toMatchObject({ status: "failed", errorCode: "AI_PROVIDER_UNAVAILABLE" });
    }
    const paused = await json(await call("GET", `/api/jobs/${job.id}`), Job);
    expect(paused).toMatchObject({
      status: "paused",
      pauseReason: "failures",
      consecutiveFailures: 3,
      nextRunAt: null,
    });
    const fire = await api.admin.query(
      "SELECT paused_at FROM scheduled_fire WHERE source = 'job' AND key = $1",
      [job.id],
    );
    expect(fire.rows[0]?.paused_at).not.toBeNull();
    expect((await notifications(job.id)).map((row) => String(row.title))).toContain(
      "Задание «Fragile» остановлено после трёх ошибок подряд",
    );

    const resumed = await json(await call("PATCH", `/api/jobs/${job.id}`, { paused: false }), Job);
    expect(resumed).toMatchObject({ status: "active", pauseReason: null, consecutiveFailures: 0 });
    expect(resumed.nextRunAt).not.toBeNull();
    await call("DELETE", `/api/ai/providers/${broken.id}`);
  });
});

describe("a run with a model", () => {
  let jobId = "";
  let providerId = "";

  beforeAll(async () => {
    await api.installPing();
    const provider = await json(
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      }),
      z.object({ id: z.string() }),
    );
    providerId = provider.id;
    fake.route("/models", { data: [{ id: "model-a" }] });
    expect((await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" })).status).toBe(
      200,
    );
    jobId = (await createJob({ title: "Digest" })).id;
  }, 60_000);

  test("the digest reaches the owner as a notification and a chat message, the cost is on the run", async () => {
    fake.requests.length = 0;
    fake.script(
      {
        toolCalls: [
          {
            name: "job_seen_check",
            args: {
              items: [
                { key: "https://habr.test/a?utm_source=feed" },
                { key: "https://habr.test/b" },
              ],
            },
          },
        ],
      },
      { text: "- [A](https://habr.test/a)\n- [B](https://habr.test/b)" },
    );
    expect((await call("POST", `/api/jobs/${jobId}/run`)).status).toBe(202);
    const run = await settledRun(jobId);
    expect(run).toMatchObject({
      status: "completed",
      trigger: "manual",
      result: "- [A](https://habr.test/a)\n- [B](https://habr.test/b)",
      steps: 2,
      drafts: 0,
    });

    const rows = await notifications(jobId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ title: "Digest" });
    expect(String(rows[0]?.body)).toContain("habr.test/a");

    const messages = await api.admin.query(
      "SELECT text, run_id, channel FROM message WHERE conversation_id = $1 AND channel = 'job'",
      [mainConversationId],
    );
    expect(messages.rows).toHaveLength(1);
    expect(String(messages.rows[0]?.text)).toStartWith("**Digest**");
    expect(messages.rows[0]?.run_id).not.toBeNull();

    // the calls are in the spending log under the job, and the run knows what they cost
    const usage = await api.admin.query(
      "SELECT count(*)::int AS n FROM ai_usage WHERE source = $1",
      [`job:${jobId}`],
    );
    expect(usage.rows[0]?.n).toBe(2);
    // the job's conversation is its own and never reaches the owner's list
    const kinds = await api.admin.query(
      "SELECT kind, count(*)::int AS n FROM conversation GROUP BY kind",
    );
    expect(kinds.rows.find((row) => row.kind === "job")?.n).toBeGreaterThanOrEqual(1);
    const chats = await json(
      await call("GET", "/api/conversations"),
      z.object({ conversations: z.array(z.object({ kind: z.string() })) }),
    );
    expect(chats.conversations.every((chat) => chat.kind !== "job")).toBe(true);
  });

  test("the model got a read-only run: no plan or question tools, the task and the rules in its message", async () => {
    const first = fake.requests.filter((item) => item.path.endsWith("/chat/completions"))[0];
    const body = z
      .object({
        tools: z.array(z.object({ function: z.object({ name: z.string() }) })),
        messages: z.array(z.object({ role: z.string(), content: z.string().nullable() })),
      })
      .parse(first?.body);
    const names = body.tools.map((tool) => tool.function.name);
    expect(names).toContain("job_seen_check");
    expect(names).toContain("web_search");
    expect(names).toContain("calendar_list");
    expect(names).toContain("calendar_find_free");
    expect(names).not.toContain("calendar_create_event");
    expect(names).not.toContain("update_plan");
    expect(names).not.toContain("ask_user");
    expect(names).not.toContain("memory_write");
    expect(names).not.toContain("jobs_create");
    const user = body.messages.find((message) => message.role === "user");
    expect(user?.content).toContain("Find new Habr articles");
    expect(user?.content).toContain("[NO_UPDATE]");
  });

  test("an item already delivered is not offered again, and a run with nothing new sends nothing", async () => {
    const before = (await notifications(jobId)).length;
    fake.requests.length = 0;
    fake.script(
      {
        toolCalls: [
          {
            name: "job_seen_check",
            args: { items: [{ key: "https://www.habr.test/a/" }, { key: "https://habr.test/c" }] },
          },
        ],
      },
      { text: "- [C](https://habr.test/c)" },
    );
    expect((await call("POST", `/api/jobs/${jobId}/run`)).status).toBe(202);
    await settledRun(jobId, 2);
    const answered = JSON.stringify(
      fake.requests.filter((item) => item.path.endsWith("/chat/completions")).at(-1)?.body,
    );
    // the second address is the first one with a www and a slash: the same item
    expect(answered).toContain("habr.test/c");
    expect(answered).toContain("seen");
    expect((await notifications(jobId)).length).toBe(before + 1);

    fake.script(
      {
        toolCalls: [{ name: "job_seen_check", args: { items: [{ key: "https://habr.test/c" }] } }],
      },
      { text: "[NO_UPDATE]" },
    );
    expect((await call("POST", `/api/jobs/${jobId}/run`)).status).toBe(202);
    const quiet = await settledRun(jobId, 3);
    expect(quiet).toMatchObject({ status: "completed", reason: "nothing_new", result: "" });
    expect((await notifications(jobId)).length).toBe(before + 1);

    const seen = await api.admin.query(
      "SELECT key FROM job_seen_item WHERE job_id = $1 ORDER BY key",
      [jobId],
    );
    expect(seen.rows.map((row) => row.key)).toEqual([
      "https://habr.test/a",
      "https://habr.test/b",
      "https://habr.test/c",
    ]);
  });

  test("a second run request while one is waiting is refused", async () => {
    fake.script({ text: "[NO_UPDATE]" });
    expect((await call("POST", `/api/jobs/${jobId}/run`)).status).toBe(202);
    const again = await call("POST", `/api/jobs/${jobId}/run`);
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ code: "JOB_ALREADY_RUNNING" });
    await settledRun(jobId, 4);
  });

  test("a write is never made by a run: even a reversible one waits as a draft in the chat", async () => {
    const before = await stamps();
    fake.script(
      { toolCalls: [{ name: "ping__stamp", args: { text: "from a job" } }] },
      { text: "I propose to stamp it." },
    );
    expect((await call("POST", `/api/jobs/${jobId}/run`)).status).toBe(202);
    const run = await settledRun(jobId, 5);
    expect(run).toMatchObject({ status: "completed", drafts: 1 });
    expect(await stamps()).toBe(before);

    const detail = await json(await call("GET", `/api/jobs/${jobId}/runs/${run?.id}`), RunDetail);
    expect(detail.toolCalls).toEqual([{ name: "ping.stamp", status: "pending" }]);

    // the card is in the owner's chat and a yes performs the write
    const pending = await json(
      await call("GET", `/api/conversations/${mainConversationId}/pending`),
      z.object({ toolCalls: z.array(z.object({ id: z.string(), name: z.string() })) }),
    );
    const card = pending.toolCalls.find((item) => item.name === "ping.stamp");
    expect(card).toBeDefined();
    const decision = await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true });
    expect(decision.status).toBe(200);
    expect(await stamps()).toBe(before + 1);
  });

  test("feedback is added to what the next run is told", async () => {
    const response = await call("POST", `/api/jobs/${jobId}/feedback`, {
      kind: "less",
      note: "no crypto news",
    });
    expect(response.status).toBe(201);
    expect(await json(response, Job)).toMatchObject({
      adjustments: "- Not this, avoid or change: no crypto news",
    });
    fake.requests.length = 0;
    fake.script({ text: "[NO_UPDATE]" });
    expect((await call("POST", `/api/jobs/${jobId}/run`)).status).toBe(202);
    await settledRun(jobId, 6);
    expect(JSON.stringify(fake.requests.at(-1)?.body)).toContain("no crypto news");
  });

  test("the buttons under a job's message name the run, and its result stands in for a note", async () => {
    const message = (await jobMessages()).find((item) => item.job?.jobId === jobId);
    expect(message?.job).toBeDefined();
    const response = await call("POST", `/api/jobs/${jobId}/feedback`, {
      kind: "more",
      jobRunId: message?.job?.jobRunId,
    });
    expect(response.status).toBe(201);
    expect((await json(response, Job)).adjustments).toContain("the result of ");

    expect((await call("POST", `/api/jobs/${jobId}/feedback`, { kind: "more" })).status).toBe(400);
    const foreign = await call("POST", `/api/jobs/${jobId}/feedback`, {
      kind: "more",
      jobRunId: "019d0000-0000-7000-8000-000000000000",
    });
    expect(foreign.status).toBe(404);
  });

  test("a digest is a view under the message, and its buttons save a note or tell the job", async () => {
    expect(
      await api.installModule(
        new URL("../../../modules/notes/", import.meta.url).pathname,
        "builtin",
      ),
    ).toBe("active");
    const job = await createJob({ title: "Links" });
    fake.script(
      {
        toolCalls: [
          {
            name: "job_digest",
            args: {
              items: [
                {
                  title: "Small models",
                  url: "https://acme.test/small",
                  summary: "Why they are enough",
                  minutes: 7,
                },
              ],
            },
          },
        ],
      },
      { toolCalls: [{ name: "ping__stamp", args: { text: "after the digest" } }] },
      { text: "One article today." },
    );
    api.telegram.clear();
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    const run = await settledRun(job.id);
    expect(run?.result).toContain("https://acme.test/small");
    // the notification is text only, so the items travel in it
    expect(String((await notifications(job.id))[0]?.body)).toContain("Small models");

    const history = await json(
      await call("GET", `/api/conversations/${mainConversationId}/messages`),
      History,
    );
    const message = history.messages.find((item) => item.job?.jobId === job.id);
    expect(message?.text).toBe("**Links**\n\nOne article today.");
    const digest = history.toolCalls.find(
      (item) => item.view !== null && item.runId === message?.runId,
    );
    const view = JSON.stringify(digest?.view);
    expect(view).toContain("7 мин");
    expect(view).toContain("notes.create");

    // in Telegram the items are a view with buttons and the proposed write a card; widgets are off by default
    await api.app.get(TelegramDeliveryService).deliver();
    const sentTexts = () => api.telegram.messages().map((item) => JSON.stringify(item.payload));
    await waitFor("the digest and the card", async () => {
      const texts = sentTexts();
      return (
        texts.some((text) => text.includes("Small models") && text.includes("wa:")) &&
        texts.some((text) => text.includes("dc:y:"))
      );
    });
    const first = sentTexts().find((text) => text.includes("One article today.")) ?? "";
    expect(first).toContain("Links");
    expect(first).not.toContain("Why they are enough");
    expect(api.telegram.of("sendWidget")).toHaveLength(0);

    const press = (action: unknown) =>
      call("POST", `/api/tool-calls/${digest?.id}/view-action`, { action });
    const note = {
      tool: "notes.create",
      input: { title: "Small models", body: "Why they are enough\n\nhttps://acme.test/small" },
    };
    expect(await (await press(note)).json()).toMatchObject({ outcome: "done" });

    const less = {
      tool: "jobs_feedback",
      input: { jobId: job.id, kind: "less", note: "Small models" },
    };
    const pressed = await json(
      await press(less),
      z.object({ outcome: z.string(), toolCall: z.object({ id: z.string() }) }),
    );
    expect(pressed.outcome).toBe("done");
    const told = await json(await call("GET", `/api/jobs/${job.id}`), Job);
    expect(told.adjustments).toBe("- Not this, avoid or change: Small models");
    expect((await call("POST", `/api/tool-calls/${pressed.toolCall.id}/undo`)).status).toBe(200);
    expect((await json(await call("GET", `/api/jobs/${job.id}`), Job)).adjustments).toBe("");
  });

  test("a job may run on the fast role, and falls back to chat while nothing is assigned to it", async () => {
    const job = await createJob({ title: "Cheap", modelRole: "fast" });
    const modelOfLastCall = () =>
      z
        .object({ model: z.string() })
        .parse(fake.requests.filter((item) => item.path.endsWith("/chat/completions")).at(-1)?.body)
        .model;

    fake.script({ text: "[NO_UPDATE]" });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    await settledRun(job.id);
    expect(modelOfLastCall()).toBe("model-a");

    fake.route("/models", { data: [{ id: "model-a" }, { id: "model-b" }] });
    expect((await call("PUT", "/api/ai/roles/fast", { providerId, model: "model-b" })).status).toBe(
      200,
    );
    fake.script({ text: "[NO_UPDATE]" });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    await settledRun(job.id, 2);
    expect(modelOfLastCall()).toBe("model-b");
  });
});

describe("the schedule", () => {
  test("a due job is queued and run by the coordinator; a paused one is left alone", async () => {
    const job = await createJob({ title: "Scheduled" });
    await call("PATCH", `/api/jobs/${job.id}`, { paused: true });
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() - interval '1 minute' WHERE source = 'job' AND key = $1",
      [job.id],
    );
    await Bun.sleep(2500);
    expect(await runsOf(job.id)).toHaveLength(0);

    // switching on again moves it to the next day it would run: the days off are not caught up
    await call("PATCH", `/api/jobs/${job.id}`, { paused: false });
    const fire = await api.admin.query(
      "SELECT fire_at > now() AS future FROM scheduled_fire WHERE source = 'job' AND key = $1",
      [job.id],
    );
    expect(fire.rows[0]?.future).toBe(true);

    fake.script({ text: "[NO_UPDATE]" });
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() - interval '1 minute' WHERE source = 'job' AND key = $1",
      [job.id],
    );
    const run = await settledRun(job.id);
    expect(run).toMatchObject({ trigger: "schedule", status: "completed" });
    // the row moved on to the next day, so it does not fire again
    const next = await api.admin.query(
      "SELECT fire_at > now() AS future FROM scheduled_fire WHERE source = 'job' AND key = $1",
      [job.id],
    );
    expect(next.rows[0]?.future).toBe(true);
  });

  test("a run that is more than half an interval late is skipped and logged, not made up", async () => {
    // more than a day: the first occurrence of a new series may be up to a day ahead and counts as the interval
    const job = await createJob({ title: "Late" });
    // days late, so it is past half the interval at any hour the suite runs
    await api.admin.query(
      "UPDATE scheduled_fire SET fire_at = now() - interval '3 days' WHERE source = 'job' AND key = $1",
      [job.id],
    );
    const run = await settledRun(job.id);
    expect(run).toMatchObject({ status: "skipped", reason: "missed", trigger: "schedule" });
    expect(run?.steps).toBe(0);
  });
});

describe("limits", () => {
  test("a run that costs more than its budget is stopped, its result is not sent and its marks are taken back", async () => {
    await api.admin.query(
      "UPDATE ai_assignment SET price_input_per_m = 1, price_output_per_m = 1 WHERE role = 'chat'",
    );
    // the worker reads the rouble rate at start; wait until it has stored it
    await waitFor("the exchange rate", async () => {
      const rate = await api.admin.query("SELECT 1 FROM exchange_rate WHERE currency = 'RUB'");
      return rate.rows.length > 0;
    });
    const job = await createJob({ title: "Dear", runBudgetRub: 20 });
    // the model is not asked a second time: the run is cut after the first call
    fake.script({
      toolCalls: [{ name: "job_seen_check", args: { items: [{ key: "https://dear.test/x" }] } }],
      usage: { prompt_tokens: 1_000_000, completion_tokens: 0, total_tokens: 1_000_000 },
    });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    const run = await settledRun(job.id);
    expect(run).toMatchObject({ status: "stopped", reason: "run_budget" });
    expect(run?.costRub).toBeGreaterThanOrEqual(20);
    const seen = await api.admin.query("SELECT 1 FROM job_seen_item WHERE job_id = $1", [job.id]);
    expect(seen.rows).toHaveLength(0);
    const sent = await notifications(job.id);
    expect(sent).toHaveLength(1);
    expect(String(sent[0]?.title)).toContain("бюджет 20 ₽ на запуск исчерпан");
    // stopped, not failed: it does not count towards the pause
    expect(await json(await call("GET", `/api/jobs/${job.id}`), Job)).toMatchObject({
      consecutiveFailures: 0,
      status: "active",
    });
  });

  test("the monthly budget of a job stops its runs, the owner is told once", async () => {
    const job = await createJob({ title: "Capped", monthBudgetRub: 10 });
    const user = await api.admin.query('SELECT id FROM "user" LIMIT 1');
    await api.admin.query(
      `INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens,
         reasoning_tokens, cost_usd, cost_rub, source) VALUES ($1, 'chat', 'model-a', 1, 0, 1, 0, 0.2, 15, $2)`,
      [user.rows[0]?.id, `job:${job.id}`],
    );
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    const first = await settledRun(job.id);
    expect(first).toMatchObject({ status: "skipped", reason: "limit_job_month" });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    await settledRun(job.id, 2);
    expect(await notifications(job.id)).toHaveLength(1);
  });

  test("the owner's own daily limit stops every job until it is lifted", async () => {
    const job = await createJob({ title: "Daily limited" });
    // the earlier runs of this file have spent well over a rouble today
    const limit = await call("PUT", "/api/usage/budget", {
      period: "month",
      dailyRub: 1,
      periodRub: null,
      runRub: null,
    });
    expect(limit.status).toBe(200);
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    expect(await settledRun(job.id)).toMatchObject({ status: "skipped", reason: "limit_day" });

    await call("PUT", "/api/usage/budget", {
      period: "month",
      dailyRub: null,
      periodRub: null,
      runRub: null,
    });
    fake.script({ text: "[NO_UPDATE]" });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    expect(await settledRun(job.id, 2)).toMatchObject({ status: "completed" });
  });
});

describe("delivery and format", () => {
  const Delivered = z.object({ chatId: z.string().nullable(), sources: z.array(z.string()) });

  test("a job with its own chat and a file keeps the main conversation clean", async () => {
    const job = await createJob({
      title: "Weekly report",
      sources: ["acme.test/changelog"],
      delivery: "chat",
      format: "file",
    });
    fake.requests.length = 0;
    fake.script({ text: "# Report\n\n- [A](https://acme.test/a)" });
    const before = (await jobMessages()).length;
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    const run = await settledRun(job.id);
    expect(run?.status).toBe("completed");
    expect(JSON.stringify(fake.requests)).toContain("acme.test/changelog");

    const saved = await json(await call("GET", `/api/jobs/${job.id}`), Delivered);
    expect(saved.sources).toEqual(["acme.test/changelog"]);
    expect(saved.chatId).not.toBeNull();
    expect((await jobMessages()).length).toBe(before);

    const history = await json(
      await call("GET", `/api/conversations/${saved.chatId}/messages`),
      z.object({
        messages: z.array(
          z.object({ text: z.string(), attachments: z.array(z.object({ name: z.string() })) }),
        ),
      }),
    );
    expect(history.messages[0]?.text).toBe("**Weekly report**");
    expect(history.messages[0]?.attachments[0]?.name).toStartWith("Weekly report ");
    const files = await api.admin.query("SELECT source FROM artifact WHERE job_run_id = $1", [
      run?.id,
    ]);
    expect(files.rows).toEqual([{ source: "job" }]);

    const detail = await json(
      await call("GET", `/api/jobs/${job.id}/runs/${run?.id}`),
      z.object({ conversationId: z.string().nullable() }),
    );
    expect(detail.conversationId).not.toBeNull();
    expect(detail.conversationId).not.toBe(saved.chatId);
  });
});

describe("templates", () => {
  test("the weekly review is offered in the owner's language and becomes an ordinary job", async () => {
    const offered = await json(
      await call("GET", "/api/job-templates"),
      z.object({
        templates: z.array(
          z.object({
            key: z.string(),
            title: z.string(),
            instruction: z.string(),
            rrule: z.string(),
            time: z.string(),
            modelRole: z.enum(["chat", "fast"]),
          }),
        ),
      }),
    );
    expect(offered.templates.map((item) => item.key)).toEqual([
      "weekly-review",
      "source-digest",
      "page-watch",
      "rate-watch",
    ]);
    const weekly = offered.templates.find((item) => item.key === "weekly-review");
    expect(weekly?.title).toBe("Еженедельный обзор");
    const { key: _key, ...fields } = weekly ?? { key: "" };
    const created = await call("POST", "/api/jobs", fields);
    expect(created.status).toBe(201);
    const job = await json(created, Job);

    fake.requests.length = 0;
    fake.script({ text: "Неделя прошла спокойно." });
    expect((await call("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    expect(await settledRun(job.id)).toMatchObject({
      status: "completed",
      result: "Неделя прошла спокойно.",
    });
    expect(JSON.stringify(fake.requests.at(-1)?.body)).toContain("Цели и план на следующую неделю");
  });
});

describe("in words", () => {
  test("jobs_create makes a confirmation card; yes creates and schedules the job", async () => {
    fake.script(
      {
        toolCalls: [
          {
            name: "jobs_create",
            args: {
              title: "Releases",
              instruction: "Check the GitHub releases of bun and tell me what is new.",
              rrule: "FREQ=WEEKLY;BYDAY=MO,FR",
              time: "10:00",
            },
          },
        ],
      },
      { text: "Confirm the job" },
    );
    const sent = await json(
      await call("POST", `/api/conversations/${mainConversationId}/messages`, {
        text: "every Monday and Friday at 10 check the bun releases",
      }),
      z.object({ runId: z.string() }),
    );
    const run = await waitFor("the card", async () => {
      const state = await json(
        await call("GET", `/api/runs/${sent.runId}`),
        z.object({
          status: z.string(),
          toolCalls: z.array(
            z.object({
              id: z.string(),
              name: z.string(),
              status: z.string(),
              preview: z.unknown(),
            }),
          ),
        }),
      );
      return state.status === "awaiting_confirmation" ? state : null;
    });
    const card = run.toolCalls[0];
    expect(card).toMatchObject({ name: "jobs_create", status: "pending" });
    expect(JSON.stringify(card?.preview)).toContain("Releases");
    expect(JSON.stringify(card?.preview)).toContain("понедельник, пятницу");
    // nothing exists before the owner says yes
    const before = await json(await call("GET", "/api/jobs"), z.object({ jobs: z.array(Job) }));
    expect(before.jobs.map((job) => job.title)).not.toContain("Releases");

    const decision = await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true });
    expect(decision.status).toBe(200);
    const after = await json(await call("GET", "/api/jobs"), z.object({ jobs: z.array(Job) }));
    const created = after.jobs.find((job) => job.title === "Releases");
    expect(created).toMatchObject({ status: "active", runBudgetRub: 20 });
    const fire = await api.admin.query(
      "SELECT rrule FROM scheduled_fire WHERE source = 'job' AND key = $1",
      [created?.id],
    );
    expect(fire.rows[0]?.rrule).toBe("FREQ=WEEKLY;BYDAY=MO,FR");
  });

  test("jobs_update and jobs_run_now each wait for a yes, then change and queue the job", async () => {
    const job = await createJob({ title: "Movable", time: "09:00" });
    const Cards = z.object({
      status: z.string(),
      toolCalls: z.array(
        z.object({ id: z.string(), name: z.string(), status: z.string(), preview: z.unknown() }),
      ),
    });
    const ask = async (name: string, args: Record<string, unknown>) => {
      fake.script({ toolCalls: [{ name, args }] }, { text: "Confirm" });
      const sent = await json(
        await call("POST", `/api/conversations/${mainConversationId}/messages`, { text: name }),
        z.object({ runId: z.string() }),
      );
      const run = await waitFor("the card", async () => {
        const state = await json(await call("GET", `/api/runs/${sent.runId}`), Cards);
        return state.status === "awaiting_confirmation" ? state : null;
      });
      const card = run.toolCalls[0];
      expect(card).toMatchObject({ name, status: "pending" });
      return { id: card?.id ?? "", preview: JSON.stringify(card?.preview) };
    };
    const read = async () =>
      json(await call("GET", `/api/jobs/${job.id}`), z.object({ time: z.string() }));
    const queued = async () =>
      (await api.admin.query("SELECT 1 FROM job_run WHERE job_id = $1", [job.id])).rows.length;

    const change = await ask("jobs_update", { jobId: job.id, time: "08:30" });
    expect(change.preview).toContain("08:30");
    expect((await read()).time).toBe("09:00");
    await call("POST", `/api/tool-calls/${change.id}/decision`, { approve: true });
    expect((await read()).time).toBe("08:30");

    const now = await ask("jobs_run_now", { jobId: job.id });
    expect(now.preview).toContain("Movable");
    expect(await queued()).toBe(0);
    await call("POST", `/api/tool-calls/${now.id}/decision`, { approve: true });
    expect(await queued()).toBe(1);
  });

  test("deleting a job takes its schedule and journal with it", async () => {
    const job = await createJob({ title: "Short lived" });
    expect((await call("DELETE", `/api/jobs/${job.id}`)).status).toBe(204);
    expect((await call("GET", `/api/jobs/${job.id}`)).status).toBe(404);
    const fire = await api.admin.query("SELECT 1 FROM scheduled_fire WHERE key = $1", [job.id]);
    expect(fire.rows).toHaveLength(0);
  });
});
