import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { type ApiHarness, startApi, apiCall, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

const SECRET = "The zeppelin pass is ordered a day ahead";

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";

const Status = z.object({ available: z.boolean(), reason: z.string().nullable() });
const Asked = z.object({ id: z.string() });
const Problem = z.object({ code: z.string() });
const State = z.object({
  status: z.enum(["queued", "running", "done", "failed", "cancelled"]),
  answer: z
    .object({ text: z.string(), links: z.array(z.object({ ref: z.number(), path: z.string() })) })
    .nullable(),
  error: z.object({ code: z.string() }).nullable(),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const status = async () => Status.parse(await (await call("GET", "/search/ask")).json());

const refusal = async (body: unknown): Promise<string> =>
  Problem.parse(await (await call("POST", "/search/ask", body)).json()).code;

async function ask(body: { question: string; overLimit?: boolean }) {
  const response = await call("POST", "/search/ask", body);
  expect(response.status).toBe(202);
  const { id } = Asked.parse(await response.json());
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const state = State.parse(await (await call("GET", `/search/ask/${id}`)).json());
    if (state.status === "done" || state.status === "failed") return { id, ...state };
    await Bun.sleep(150);
  }
  throw new Error("no answer in time");
}

const count = async (table: "ai_usage" | "tool_call" | "message"): Promise<number> =>
  Number((await api.admin.query(`SELECT count(*) AS n FROM ${table}`)).rows[0]?.n);

const sentToModel = (from: number): string => JSON.stringify(fake.requests.slice(from));

const search = { toolCalls: [{ name: "search", args: { query: "zeppelin" } }] };

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  const written = await call("PUT", "/memory/file", { path: "travel.md", content: SECRET });
  expect(written.ok).toBe(true);
}, 240_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("a question to the search", () => {
  test("without a model the button learns why and nothing is queued", async () => {
    expect(await status()).toEqual({ available: false, reason: "not_configured" });
    expect(await refusal({ question: "Where is the zeppelin?" })).toBe("AI_NOT_CONFIGURED");
  });

  test("is answered by the worker with real links only and writes nothing", async () => {
    fake.route("/models", { data: [{ id: "model-a" }] });
    const provider = z.object({ id: z.string() }).parse(
      await (
        await call("POST", "/ai/providers", {
          kind: "custom",
          name: "Local",
          baseUrl: fake.url,
          apiKey: "sk-owner-secret-key-123",
        })
      ).json(),
    );
    // only the chat role: the role of the search falls back to it
    const set = await call("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" });
    expect(set.status).toBe(200);
    expect(await status()).toEqual({ available: true, reason: null });

    const messages = await count("message");
    fake.script(
      search,
      { toolCalls: [{ name: "memory_write", args: { path: "travel.md", content: "owned" } }] },
      { text: "A day ahead [1][9], see https://evil.example/pass" },
    );
    const run = await ask({ question: "When do I order the zeppelin pass?" });
    expect(run.status).toBe("done");
    expect(run.answer?.text).toBe("A day ahead [1], see");
    expect(run.answer?.links).toEqual([{ ref: 1, path: "/memory?file=travel.md" }]);

    const file = await (await call("GET", "/memory/file?path=travel.md")).text();
    expect(file).toContain(SECRET);
    expect(file).not.toContain("owned");
    expect(await count("tool_call")).toBe(0);
    expect(await count("message")).toBe(messages);
    const usage = await api.admin.query("SELECT source FROM ai_usage");
    expect(usage.rows.map((row) => String(row.source))).toEqual(Array(3).fill(`search:${run.id}`));
    expect((await call("GET", "/search/ask/00000000-0000-0000-0000-000000000000")).status).toBe(
      404,
    );
  });

  test("a section the owner keeps from the model never reaches it", async () => {
    const saved = await call("PUT", "/search/sections", { hidden: ["memory"] });
    expect(saved.status).toBe(200);
    const from = fake.requests.length;
    fake.script(search, { text: "Nothing was found" });
    expect((await ask({ question: "When do I order the zeppelin pass?" })).status).toBe("done");
    expect(sentToModel(from)).not.toContain("ordered a day ahead");
    expect(sentToModel(from)).not.toContain("memory_read");
    // the ordinary search is not affected
    const plain = await (await call("GET", "/search?q=zeppelin")).text();
    expect(plain).toContain("travel.md");
  });

  test("reads through the lookups of modules, and a closed section takes its copies with it", async () => {
    const notes = new URL("../../../modules/notes/", import.meta.url).pathname;
    expect(await api.installModule(notes, "builtin")).toBe("active");
    const note = await call("POST", "/module-actions", {
      module: "notes",
      tool: "notes.create",
      input: { title: "Hangar", body: "The dirigible gate code is 4512" },
    });
    expect(note.ok).toBe(true);
    // a file that came with a chat and an event a module put on the calendar
    await api.admin.query(
      `INSERT INTO artifact (user_id, kind, title, mime, source, conversation_id, search_text, updated_at)
       SELECT id, 'document', 'dirigible ticket', 'text/plain', 'owner', gen_random_uuid(), 'dirigible ticket', now()
       FROM "user" LIMIT 1`,
    );
    const event = await call("POST", "/calendar/events", {
      title: "dirigible boarding",
      start: "2030-05-01T10:00",
      end: "2030-05-01T11:00",
    });
    expect(event.ok).toBe(true);
    await api.admin.query("UPDATE calendar_event SET source = 'mod:notes'");
    const looking = [
      {
        toolCalls: [
          { name: "search", args: { query: "dirigible" } },
          { name: "calendar_list", args: { from: "2030-05-01", to: "2030-05-02" } },
        ],
      },
      { toolCalls: [{ name: "notes__search", args: { query: "dirigible" } }] },
      { text: "Found [1]" },
    ];

    expect((await call("PUT", "/search/sections", { hidden: [] })).ok).toBe(true);
    let from = fake.requests.length;
    fake.script(...looking);
    expect((await ask({ question: "What about the dirigible?" })).status).toBe("done");
    for (const seen of ["gate code is 4512", "dirigible ticket", "dirigible boarding"]) {
      expect(sentToModel(from)).toContain(seen);
    }

    const hidden = ["chats", "module:notes"];
    expect((await call("PUT", "/search/sections", { hidden })).ok).toBe(true);
    from = fake.requests.length;
    fake.script(...looking);
    expect((await ask({ question: "What about the dirigible?" })).status).toBe("done");
    for (const unseen of ["gate code is 4512", "dirigible ticket", "dirigible boarding"]) {
      expect(sentToModel(from)).not.toContain(unseen);
    }
    expect(sentToModel(from)).toContain("Unknown tool notes__search");
  });

  test("past a spending limit the owner has to agree first", async () => {
    const budget = await call("PUT", "/usage/budget", {
      period: "month",
      dailyRub: 1,
      periodRub: null,
      runRub: null,
    });
    expect(budget.status).toBe(200);
    await api.admin.query(
      `INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens, cost_usd, cost_rub, source)
       SELECT id, 'chat', 'model-a', 1, 0, 1, 0, 0.1, 5, 'run:e' FROM "user" LIMIT 1`,
    );
    expect(await status()).toEqual({ available: false, reason: "limit_day" });
    expect(await refusal({ question: "zeppelin?" })).toBe("AI_BUDGET_CONFIRM_REQUIRED");
    fake.script({ text: "Agreed" });
    expect((await ask({ question: "zeppelin?", overLimit: true })).answer?.text).toBe("Agreed");
  });

  test("a question can be taken back while the model is answering it", async () => {
    await call("PUT", "/usage/budget", {
      period: "month",
      dailyRub: null,
      periodRub: null,
      runRub: null,
    });
    fake.script({ text: "a long answer that takes its time to come", chunkDelayMs: 1000 });
    const from = fake.requests.length;
    const { id } = Asked.parse(
      await (await call("POST", "/search/ask", { question: "zeppelin again?" })).json(),
    );
    for (let attempt = 0; fake.requests.length === from; attempt += 1) {
      if (attempt > 200) throw new Error("the model was never asked");
      await Bun.sleep(50);
    }
    expect((await call("DELETE", `/search/ask/${id}`)).status).toBe(204);
    const read = async () => State.parse(await (await call("GET", `/search/ask/${id}`)).json());
    expect((await read()).status).toBe("cancelled");
    await Bun.sleep(2000);
    expect(await read()).toEqual({ status: "cancelled", answer: null, error: null });
    fake.clearScript();

    // an answer that is there already stays, and a question of nobody is not found
    fake.script({ text: "Quick" });
    const done = await ask({ question: "zeppelin once more?" });
    expect((await call("DELETE", `/search/ask/${done.id}`)).status).toBe(204);
    expect(State.parse(await (await call("GET", `/search/ask/${done.id}`)).json()).status).toBe(
      "done",
    );
    expect((await call("DELETE", `/search/ask/${crypto.randomUUID()}`)).status).toBe(404);
  });

  test("an API token can neither ask, read, cancel nor open a hidden section", async () => {
    const made = await call("POST", "/tokens", {
      name: "Script",
      permissions: {
        chats: "write",
        modules: "write",
        memory: "write",
        artifacts: "write",
        calendar: "write",
        jobs: "write",
        ai: "write",
        settings: "write",
      },
      modules: [],
    });
    const { secret } = z.object({ secret: z.string() }).parse(await made.json());
    const spent = await count("ai_usage");
    const some = crypto.randomUUID();
    for (const [method, path, body] of [
      ["GET", "/search/ask", undefined],
      ["POST", "/search/ask", { question: "zeppelin?" }],
      ["GET", `/search/ask/${some}`, undefined],
      ["DELETE", `/search/ask/${some}`, undefined],
      ["PUT", "/search/sections", { hidden: [] }],
    ] as const) {
      const response = await fetch(`${api.base}/api${path}`, {
        method,
        headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
        ...(body && { body: JSON.stringify(body) }),
      });
      expect([method, path, response.status]).toEqual([method, path, 403]);
    }
    expect(await count("ai_usage")).toBe(spent);
  });
});
