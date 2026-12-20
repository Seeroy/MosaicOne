import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { unzipSync } from "fflate";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { type FakeRemote, startFakeRemote } from "./fixtures/mcp-echo/http.ts";
import {
  apiCall,
  type ApiHarness,
  json,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
} from "./harness.ts";

// a task waits for the poller and the breath between two runs
setDefaultTimeout(60_000);

const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let main = "";
let providerId = "";

const Id = z.object({ id: z.string() });

const Task = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  reason: z.string().nullable(),
  confirmation: z.string(),
  runs: z.number(),
  stepsDone: z.number(),
  stepsTotal: z.number(),
  spentRub: z.number(),
  waiting: z.number(),
  working: z.boolean(),
});
const Pending = z.object({
  toolCalls: z.array(z.object({ id: z.string(), name: z.string(), kind: z.string() })),
});
const History = z.object({
  messages: z.array(z.object({ channel: z.string(), text: z.string() })),
});
const Decided = z.object({ continuationRunId: z.string().nullable() });

const call = apiCall(
  () => api.base,
  () => cookie,
);

async function waitFor<T>(
  what: string,
  read: () => Promise<T | null | undefined | false>,
  timeoutMs = 40_000,
): Promise<T> {
  const until = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > until) {
      const tasks = await api.admin.query(
        "SELECT title, status, reason, runs, stalled_runs, failed_runs FROM background_task",
      );
      throw new Error(
        `timed out waiting for ${what}: ${JSON.stringify(tasks.rows)}, answers left ${fake.clearScript()}`,
      );
    }
    await Bun.sleep(150);
  }
}

const taskOf = async (id: string) => json(await call("GET", `/api/background-tasks/${id}`), Task);

const taskIs = (id: string, status: string) =>
  waitFor(`task ${status}`, async () => {
    const task = await taskOf(id);
    return task.status === status ? task : null;
  });

const pending = async () =>
  (await json(await call("GET", `/api/conversations/${main}/pending`), Pending)).toolCalls;

const history = async () =>
  (await json(await call("GET", `/api/conversations/${main}/messages`), History)).messages;

const create = (fields: Record<string, unknown> = {}) =>
  call("POST", "/api/background-tasks", {
    conversationId: main,
    goal: "Go through the Acme notes and put a plan together",
    doneWhen: "A memory file with the plan exists",
    budgetRub: 50,
    timeLimitMinutes: 60,
    ...fields,
  });

async function started(fields: Record<string, unknown> = {}) {
  const response = await create(fields);
  expect(response.status).toBe(202);
  return json(response, Task);
}

const plan = (status: "in_progress" | "done") => ({
  name: "update_plan",
  args: {
    steps: [
      { text: "Read the notes", action: "read", status },
      { text: "Save the plan", action: "write", status: status === "done" ? "done" : "pending" },
    ],
  },
});
const checkpoint = (notes: string, done = false) => ({
  name: "task_checkpoint",
  args: { notes, report: `Report: ${notes}`, done },
});
const write = {
  name: "memory_create",
  args: { path: "acme-plan.md", content: "# Acme plan" },
};

const Request = z.object({
  messages: z.array(z.object({ role: z.string(), content: z.unknown() })),
  tools: z.array(z.object({ function: z.object({ name: z.string() }) })).default([]),
});

/** The requests of runs of tasks, with the one message such a run starts from */
const stepRequests = () =>
  fake.requests.flatMap((request) => {
    const body = Request.safeParse(request.body);
    if (!body.success) return [];
    const prompt = body.data.messages.find(
      (message) =>
        message.role === "user" && String(message.content).startsWith("Background task "),
    );
    return prompt
      ? [{ prompt: String(prompt.content), tools: body.data.tools.map((t) => t.function.name) }]
      : [];
  });

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  main = (await json(await call("GET", "/api/conversations/main"), Id)).id;
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("without a model", () => {
  let kept = "";

  test("three tasks may be unfinished, and they wait on pause", async () => {
    const tasks = [];
    for (let index = 0; index < 3; index += 1) tasks.push(await started({ title: `T${index}` }));
    expect(tasks[0]).toMatchObject({ status: "active", confirmation: "ask", runs: 0 });
    const refused = await create();
    expect(refused.status).toBe(409);
    expect(await refused.json()).toMatchObject({ code: "BACKGROUND_LIMIT_REACHED" });

    for (const task of tasks)
      expect(await taskIs(task.id, "paused")).toMatchObject({ reason: "ai_unavailable", runs: 0 });
    for (const task of tasks.slice(1)) {
      expect((await call("POST", `/api/background-tasks/${task.id}/stop`)).status).toBe(200);
      const again = await call("POST", `/api/background-tasks/${task.id}/resume`);
      expect(again.status).toBe(409);
      expect(await again.json()).toMatchObject({ code: "BACKGROUND_FINISHED" });
    }
    kept = tasks[0]?.id ?? "";
  });

  test("the task goes on by itself once a model is there, and ends when its criterion is met", async () => {
    const provider = await json(
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      }),
      Id,
    );
    providerId = provider.id;
    fake.route("/models", { data: [{ id: "model-a" }] });
    fake.script({ toolCalls: [plan("done"), checkpoint("all read", true)] }, { text: "Finished." });
    await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" });
    expect(await taskIs(kept, "done")).toMatchObject({ runs: 1, stepsDone: 2, stepsTotal: 2 });
    const report = await waitFor("the report", async () =>
      (await history()).find(
        (message) => message.channel === "task" && /Report: all/.test(message.text),
      ),
    );
    expect(report.text).toContain("T0");
    const usage = await api.admin.query(
      "SELECT count(*)::int AS n FROM ai_usage WHERE source = $1",
      [`background:${kept}`],
    );
    expect(usage.rows[0]?.n).toBeGreaterThan(0);
  });
});

describe("a task started by a card", () => {
  let taskId = "";

  test("starting waits for the owner even in auto plus, and the level of the chat is not passed on", async () => {
    await call("PUT", `/api/conversations/${main}/confirmation`, { level: "auto_plus" });
    fake.script(
      {
        toolCalls: [
          {
            name: "task_start",
            args: {
              title: "Trip",
              goal: "Plan the Acme offsite",
              doneWhen: "A plan is saved",
              budgetRub: 30,
              timeLimitMinutes: 60,
              confirmationLevel: "auto_plus",
            },
          },
        ],
      },
      { text: "Confirm the card." },
    );
    await call("POST", `/api/conversations/${main}/messages`, {
      text: "do it in the background",
    });
    const card = await waitFor("the card", async () =>
      (await pending()).find((item) => item.name === "task_start"),
    );
    fake.requests.length = 0;
    fake.script(
      { toolCalls: [plan("in_progress"), write, checkpoint("notes of run one")] },
      { text: "A step." },
      { toolCalls: [plan("done"), checkpoint("notes of run two", true)] },
      { text: "Done." },
    );
    expect(
      (await call("POST", `/api/tool-calls/${card.id}/decision`, { approve: true })).status,
    ).toBe(200);
    const row = await api.admin.query("SELECT id FROM background_task WHERE title = 'Trip'");
    taskId = String(row.rows[0]?.id);
    expect(await taskIs(taskId, "done")).toMatchObject({
      confirmation: "ask",
      runs: 2,
      waiting: 1,
    });
    await call("PUT", `/api/conversations/${main}/confirmation`, { level: "ask" });
  });

  test("a run starts from the notes, and has no way to start another task or a job", async () => {
    const [first, , third] = stepRequests();
    expect(first?.prompt).toContain("Plan the Acme offsite");
    expect(third?.prompt).toContain("notes of run one");
    expect(first?.tools).toContain("task_checkpoint");
    expect(first?.tools).not.toContain("task_start");
    expect(first?.tools.filter((name) => name.startsWith("jobs_"))).toEqual([]);
  });

  test("the reversible write of the task waited as a card in the chat, and deciding it starts no answer", async () => {
    const card = (await pending()).find((item) => item.name === "memory_create");
    expect(card).toBeDefined();
    const files = () =>
      api.admin.query("SELECT 1 FROM artifact WHERE memory_path = 'acme-plan.md'");
    expect((await files()).rowCount).toBe(0);
    const decided = await json(
      await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true }),
      Decided,
    );
    expect(decided.continuationRunId).toBeNull();
    expect((await files()).rowCount).toBe(1);
    const told = await api.admin.query(
      "SELECT ref FROM notification WHERE source = 'background' AND ref->>'taskId' = $1",
      [taskId],
    );
    expect(told.rows[0]?.ref).toMatchObject({ type: "task-cards" });
    const audit = await api.admin.query(
      "SELECT 1 FROM audit_log WHERE action = 'background_task.done' AND resource_id = $1",
      [taskId],
    );
    expect(audit.rowCount).toBe(1);
  });
});

describe("what the owner decides", () => {
  test("a question pauses the task, and the answer lets it go on", async () => {
    fake.requests.length = 0;
    fake.script(
      {
        toolCalls: [
          { name: "ask_user", args: { question: "Which city?", options: ["Kazan", "Perm"] } },
        ],
      },
      { text: "Waiting." },
    );
    const task = await started({ title: "Ask" });
    expect(await taskIs(task.id, "paused")).toMatchObject({ reason: "decision", waiting: 1 });
    const question = await waitFor("the question", async () =>
      (await pending()).find((item) => item.kind === "ask"),
    );
    fake.script({ toolCalls: [plan("done"), checkpoint("city chosen", true)] }, { text: "Done." });
    const answered = await json(
      await call("POST", `/api/tool-calls/${question.id}/answer`, { choices: ["Kazan"] }),
      Decided,
    );
    expect(answered.continuationRunId).toBeNull();
    await taskIs(task.id, "done");
    expect(stepRequests().at(-1)?.prompt).toContain("Kazan");
  });

  test("runs that move nothing pause it; the level, pause, resume and stop are the owner's", async () => {
    fake.script({ text: "Hm." }, { text: "Hm." }, { text: "Hm." });
    const task = await started({ title: "Stuck" });
    // the breath between runs is cut short
    const hurry = setInterval(
      () =>
        void api.admin.query("UPDATE background_task SET next_run_at = now() WHERE id = $1", [
          task.id,
        ]),
      500,
    );
    try {
      expect(await taskIs(task.id, "paused")).toMatchObject({ reason: "no_progress", runs: 3 });
    } finally {
      clearInterval(hurry);
    }
    const level = await call("PUT", `/api/background-tasks/${task.id}/confirmation`, {
      level: "auto",
    });
    expect(await level.json()).toMatchObject({ confirmation: "auto" });

    fake.script({ toolCalls: [plan("in_progress"), checkpoint("again")] }, { text: "Went on." });
    expect(
      await (await call("POST", `/api/background-tasks/${task.id}/resume`)).json(),
    ).toMatchObject({ status: "active", reason: null });
    await waitFor("the run after resume", async () => {
      const now = await taskOf(task.id);
      return now.runs === 4 && !now.working && now.stepsTotal === 2;
    });
    expect(
      await (await call("POST", `/api/background-tasks/${task.id}/pause`)).json(),
    ).toMatchObject({ status: "paused", reason: "owner" });
    expect(
      await (await call("POST", `/api/background-tasks/${task.id}/stop`)).json(),
    ).toMatchObject({ status: "stopped", reason: "owner" });
  });
});

describe("limits and a restart", () => {
  test("the money limit stops a task for good", async () => {
    // an unpriced model: 10 000 tokens count as 2 RUB against a limit of one
    fake.script(
      { toolCalls: [plan("in_progress")], usage: { prompt_tokens: 10_000, completion_tokens: 0 } },
      { text: "More." },
    );
    const task = await started({ title: "Cheap", budgetRub: 1 });
    const ended = await taskIs(task.id, "stopped");
    expect(ended).toMatchObject({ reason: "budget", runs: 1 });
    expect(ended.spentRub).toBeGreaterThanOrEqual(1);
    fake.clearScript();
  });

  test("the cap on runs stops a task", async () => {
    fake.script({ toolCalls: [plan("in_progress"), checkpoint("one")] }, { text: "One." });
    const task = await started({ title: "Once", maxRuns: 1 });
    expect(await taskIs(task.id, "stopped")).toMatchObject({ reason: "runs", runs: 1 });
  });

  test("a run a dead worker left behind is closed, and the task carries on", async () => {
    fake.script(
      { toolCalls: [plan("in_progress"), checkpoint("before the crash")] },
      { text: "1" },
    );
    const task = await started({ title: "Restart" });
    await waitFor("the first run", async () => {
      const now = await taskOf(task.id);
      return now.runs === 1 && !now.working;
    });
    fake.requests.length = 0;
    fake.script({ toolCalls: [plan("done"), checkpoint("after", true)] }, { text: "2" });
    const run = await api.admin.query(
      `UPDATE agent_run SET status = 'running', finished_at = NULL
         WHERE conversation_id = (SELECT work_conversation_id FROM background_task WHERE id = $1)
         RETURNING id`,
      [task.id],
    );
    const left = String(run.rows[0]?.id);
    await api.admin.query(
      `UPDATE background_task SET run_id = $2, leased_at = now() - interval '5 minutes',
         next_run_at = now() WHERE id = $1`,
      [task.id, left],
    );
    expect(await taskIs(task.id, "done")).toMatchObject({ runs: 2 });
    const closed = await api.admin.query("SELECT status, error_code FROM agent_run WHERE id = $1", [
      left,
    ]);
    expect(closed.rows[0]).toMatchObject({
      status: "interrupted",
      error_code: "AGENT_RUN_INTERRUPTED",
    });
    expect(stepRequests()[0]?.prompt).toContain("The previous run was interrupted");
    expect(stepRequests()[0]?.prompt).toContain("before the crash");
  });
});

describe("Telegram", () => {
  test("one message shows a task, and its buttons work", async () => {
    // a question keeps the task still while its message is looked at
    fake.script(
      { toolCalls: [{ name: "ask_user", args: { question: "Go?", options: ["a", "b"] } }] },
      { text: "Waiting." },
    );
    api.telegram.clear();
    const task = await started({ title: "Pocket" });
    await taskIs(task.id, "paused");
    const sent = () =>
      JSON.stringify(
        [...api.telegram.messages(), ...api.telegram.of("editMessageText")].map(
          (item) => item.payload,
        ),
      );
    await waitFor("the message with Resume", async () => sent().includes(`bg:r:${task.id}`));
    await postUpdate(api, SECRET, {
      update_id: 910_001,
      callback_query: {
        id: "bg1",
        chat_instance: "ci",
        from: { id: Number(OWNER_TELEGRAM_ID), is_bot: false, first_name: "Alex" },
        data: `bg:s:${task.id}`,
        message: {
          message_id: 7,
          date: 0,
          chat: { id: Number(OWNER_TELEGRAM_ID), type: "private" },
          text: "task",
        },
      },
    });
    expect(await taskIs(task.id, "stopped")).toMatchObject({ reason: "owner" });
    const audit = await api.admin.query(
      "SELECT source FROM audit_log WHERE action = 'background_task.stop' AND resource_id = $1",
      [task.id],
    );
    expect(audit.rows.map((row) => row.source)).toContain("telegram");
  });
});

const runStatuses = async (taskId: string): Promise<string[]> =>
  (
    await api.admin.query(
      `SELECT r.status FROM agent_run r
         JOIN background_task t ON r.conversation_id = t.work_conversation_id
        WHERE t.id = $1 ORDER BY r.id`,
      [taskId],
    )
  ).rows.map((row) => String(row.status));
const stop = (id: string) => call("POST", `/api/background-tasks/${id}/stop`);

describe("a task of a project chat", () => {
  test("the instruction and the files of the project reach its runs", async () => {
    const project = await json(
      await call("POST", "/api/projects", {
        title: "Offsite",
        instruction: "Always count the Acme budget twice",
      }),
      Id,
    );
    expect(
      (
        await call("PATCH", `/api/projects/${project.id}`, {
          model: { providerId, model: "model-b" },
        })
      ).status,
    ).toBe(200);
    const chat = await json(
      await call("POST", "/api/conversations", { projectId: project.id }),
      Id,
    );
    const file = await json(
      await call("POST", "/api/attachments", {
        fileName: "venue.txt",
        mime: "text/plain",
        contentBase64: Buffer.from("The venue of the offsite is the Acme Hall").toString("base64"),
        conversationId: chat.id,
      }),
      Id,
    );
    expect(
      (await call("POST", `/api/projects/${project.id}/files`, { artifactIds: [file.id] })).status,
    ).toBe(200);
    fake.requests.length = 0;
    fake.script(
      {
        toolCalls: [
          {
            name: "artifact_create",
            args: { kind: "document", title: "venue.md", content: "Hall" },
          },
        ],
      },
      { toolCalls: [plan("done"), checkpoint("seen", true)] },
      { text: "Seen." },
    );
    const task = await started({
      conversationId: chat.id,
      title: "Venue",
      goal: "Pick the venue of the offsite",
      doneWhen: "The venue is named",
    });
    await taskIs(task.id, "done");
    // a task at "ask" proposes the file, the owner's yes makes it
    const card = (
      await json(await call("GET", `/api/conversations/${chat.id}/pending`), Pending)
    ).toolCalls.find((item) => item.name === "artifact_create");
    expect(
      (await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true })).status,
    ).toBe(200);
    const asked = JSON.stringify(fake.requests[0]?.body);
    expect(asked).toContain("Always count the Acme budget twice");
    expect(asked).toContain("venue.txt");
    expect(asked).toContain("Passages from the files of this project");
    expect(asked).toContain("Acme Hall");
    expect(fake.requests[0]?.body).toMatchObject({ model: "model-b" });

    const ended = await json(
      await call("GET", `/api/background-tasks?conversationId=${chat.id}&finished=true`),
      z.object({ tasks: z.array(Id) }),
    );
    expect(ended.tasks.map((item) => item.id)).toEqual([task.id]);
    // what the task made in its hidden conversation belongs to the project of the chat
    const knowledge = await json(
      await call("GET", `/api/projects/${project.id}`),
      z.object({ files: z.array(z.object({ title: z.string() })) }),
    );
    expect(knowledge.files.map((item) => item.title)).toContain("venue.md");
  });
});

describe("a task and a real MCP server", () => {
  const Server = z.object({ id: z.string(), status: z.string() });
  const Servers = z.object({ servers: z.array(Server) });
  let remote: FakeRemote;
  let serverId = "";

  beforeAll(async () => {
    remote = startFakeRemote();
    const added = await json(
      await call("POST", "/api/extensions/servers", {
        source: {
          kind: "url",
          url: remote.url,
          title: "Acme",
          headers: [{ name: "Authorization", value: `Bearer ${remote.token}` }],
        },
      }),
      Server,
    );
    serverId = added.id;
    await waitFor("the server checked", async () => {
      const listed = await json(await call("GET", "/api/extensions"), Servers);
      return listed.servers.find((item) => item.id === serverId && item.status === "ready");
    });
  });

  afterAll(async () => {
    await call("DELETE", `/api/extensions/servers/${serverId}`);
    await remote?.stop();
  });

  const note = { name: "mcp_acme_note", args: { text: "from the task" } };

  test("a write of a server set to ask pauses the task until the owner decides", async () => {
    fake.script({ toolCalls: [plan("in_progress"), note] }, { text: "Waiting." });
    const task = await started({ title: "Asking server" });
    expect(await taskIs(task.id, "paused")).toMatchObject({ reason: "decision", waiting: 1 });
    const card = (await pending()).find((item) => item.name === "mcp_acme_note");
    expect(card).toMatchObject({ kind: "write" });
    fake.script({ toolCalls: [plan("done"), checkpoint("noted", true)] }, { text: "Done." });
    await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: true });
    await taskIs(task.id, "done");
  });

  test("with asking switched off the task writes at once", async () => {
    await call("PATCH", `/api/extensions/servers/${serverId}`, { askBeforeWrite: false });
    fake.requests.length = 0;
    fake.script(
      { toolCalls: [note] },
      { toolCalls: [plan("done"), checkpoint("noted", true)] },
      { text: "Done." },
    );
    const task = await started({ title: "Trusted server" });
    await taskIs(task.id, "done");
    expect(JSON.stringify(fake.requests.at(-1)?.body)).toContain("kept: from the task");
  });
});

describe("cutting and holding a task", () => {
  const slow = { text: "a long answer that takes its time to come", chunkDelayMs: 1000 };

  test("pause and stop cut the run that is going", async () => {
    fake.script(slow);
    const task = await started({ title: "Cut" });
    await waitFor("a run going", async () => (await runStatuses(task.id)).includes("running"));
    expect((await call("POST", `/api/background-tasks/${task.id}/pause`)).status).toBe(200);
    await waitFor("the run cut", async () => (await runStatuses(task.id)).includes("stopped"));
    expect(await taskOf(task.id)).toMatchObject({ status: "paused", reason: "owner", runs: 1 });

    fake.clearScript();
    fake.script(slow);
    await waitFor("the lease given up", async () => !(await taskOf(task.id)).working);
    expect((await call("POST", `/api/background-tasks/${task.id}/resume`)).status).toBe(200);
    await waitFor("the next run", async () => (await runStatuses(task.id))[1] === "running");
    expect((await stop(task.id)).status).toBe(200);
    await waitFor("it cut", async () => (await runStatuses(task.id))[1] === "stopped");
    await Bun.sleep(1000);
    expect(await taskOf(task.id)).toMatchObject({ status: "stopped", reason: "owner", runs: 2 });
    fake.clearScript();
  });

  test("a spending limit of the hub holds a task until there is room again", async () => {
    await call("PUT", "/api/usage/budget", {
      period: "month",
      dailyRub: 1,
      periodRub: null,
      runRub: null,
    });
    await api.admin.query(
      `INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens,
         reasoning_tokens, cost_usd, cost_rub, source)
       SELECT id, 'chat', 'model-a', 1, 0, 1, 0, 0.1, 5, 'run:limit' FROM "user"`,
    );
    fake.requests.length = 0;
    const task = await started({ title: "Held" });
    expect(await taskIs(task.id, "paused")).toMatchObject({ reason: "ai_unavailable", runs: 0 });
    expect(stepRequests()).toEqual([]);

    fake.script({ toolCalls: [plan("done"), checkpoint("went on", true)] }, { text: "Done." });
    await call("PUT", "/api/usage/budget", {
      period: "month",
      dailyRub: null,
      periodRub: null,
      runRub: null,
    });
    expect(await taskIs(task.id, "done")).toMatchObject({ runs: 1 });
  });

  test("an API token cannot raise the level of a task", async () => {
    fake.script(slow);
    const task = await started({ title: "Level" });
    const token = await json(
      await call("POST", "/api/tokens", {
        name: "Script",
        permissions: {
          chats: "write",
          modules: "write",
          memory: "write",
          artifacts: "write",
          calendar: "write",
          jobs: "write",
        },
        modules: [],
      }),
      z.object({ secret: z.string() }),
    );
    const withToken = (method: string, path: string, body?: unknown): Promise<Response> =>
      fetch(`${api.base}${path}`, {
        method,
        headers: { authorization: `Bearer ${token.secret}`, "content-type": "application/json" },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
    const path = `/api/background-tasks/${task.id}`;
    expect((await withToken("PUT", `${path}/confirmation`, { level: "auto_plus" })).status).toBe(
      403,
    );
    // the same token reaches the rest of the section
    expect((await withToken("GET", path)).status).toBe(200);
    expect((await taskOf(task.id)).confirmation).toBe("ask");
    await stop(task.id);
    fake.clearScript();
  });

  test("tasks are in the export, and deleting a period takes those that ended before it", async () => {
    fake.script(slow);
    const going = await started({ title: "Still going" });
    const { id } = await json(await call("POST", "/api/data/export", {}), Id);
    await waitFor("the export", async () => {
      const list = await json(
        await call("GET", "/api/data/exports"),
        z.object({ exports: z.array(z.object({ id: z.string(), status: z.string() })) }),
      );
      return list.exports.find((item) => item.id === id)?.status === "ready";
    });
    const archive = await call("POST", `/api/data/exports/${id}/download`, {});
    const files = unzipSync(new Uint8Array(await archive.arrayBuffer()));
    const exported = new TextDecoder().decode(files["tasks.json"]);
    expect(exported).toContain("Still going");
    expect(exported).toContain("Venue");

    const before = new Date(Date.now() + 60_000).toISOString();
    expect(
      (await call("POST", "/api/data/delete", { scope: "period", before, confirm: "delete" }))
        .status,
    ).toBe(200);
    const left = await api.admin.query("SELECT title FROM background_task");
    expect(left.rows.map((row) => row.title)).toEqual(["Still going"]);
    const hidden = await api.admin.query(
      "SELECT count(*)::int AS n FROM conversation WHERE kind = 'job' AND title = 'Venue'",
    );
    expect(hidden.rows[0]?.n).toBe(0);
    await stop(going.id);
    fake.clearScript();
  });
});
