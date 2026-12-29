import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  spyOn,
  test,
} from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { withProductionGuards } from "@mosaic/ai/testing/guards";
import { type AccountRights, AppError, DEFAULT_RIGHTS } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { signInitData } from "@mosaic/telegram";
import { textOf } from "@mosaic/telegram/testing";
import { type FakeWeb, startFakeWeb } from "@mosaic/web-layer/testing";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  BOT_TOKEN,
  codeInLink,
  cookieOf,
  json,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";

// what an account may do, and every way around it that was tried (ADR-0077)

setDefaultTimeout(120_000);

const SAM = 700001;
const KIM = 700002;
const WEBHOOK = webhookSecret(Buffer.alloc(32).toString("base64"));
const OWNER_KEY = "sk-owner-secret-key-123";

let api: ApiHarness;
let fake: FakeOpenAi;
let web: FakeWeb;
let manager: ModuleManager;
let owner = "";
let sam = "";
let samId = "";
let providerId = "";

const call = apiCall(
  () => api.base,
  () => owner,
);
const asSam = (method: string, path: string, body?: unknown) => call(method, path, body, sam);

const Problem = z.object({ code: z.string() });
const Id = z.object({ id: z.string() });

const refusal = async (response: Promise<Response>): Promise<string> => {
  const answer = await response;
  return `${answer.status} ${Problem.parse(await answer.json()).code}`;
};

const rows = async (query: string, values: unknown[] = []): Promise<Record<string, unknown>[]> =>
  (await api.admin.query(query, values)).rows;
const count = async (from: string, values: unknown[] = []): Promise<number> =>
  Number((await rows(`SELECT count(*)::int AS n FROM ${from}`, values))[0]?.["n"]);

let rights: AccountRights = DEFAULT_RIGHTS;

/** what Sam may do from now on: the least there is, plus the given */
const give = async (change: Partial<AccountRights>): Promise<void> => {
  rights = { ...DEFAULT_RIGHTS, ...change };
  const saved = await call("PUT", `/api/accounts/${samId}/rights`, { rights });
  expect(saved.status).toBe(204);
};

let updateId = 100;
const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, WEBHOOK, { update_id: (updateId += 1), ...update });
const person = (id: number) => ({ id, is_bot: false, first_name: "Sam", language_code: "en" });
const say = (id: number, text: string) =>
  deliver({
    message: {
      message_id: updateId + 1,
      date: Math.floor(Date.now() / 1000),
      chat: { id, type: "private", first_name: "Sam" },
      from: person(id),
      text,
      ...(text.startsWith("/") && {
        entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]?.length ?? 0 }],
      }),
    },
  });
const press = (id: number, data: string) =>
  deliver({
    callback_query: {
      id: "cb",
      chat_instance: "ci",
      from: person(id),
      data,
      message: { message_id: 7, date: 0, chat: { id, type: "private", first_name: "Sam" } },
    },
  });
const heard = (chatId: number): string =>
  api.telegram.calls
    .filter((item) => item.payload["chat_id"] === chatId)
    .filter((item) => item.method.startsWith("send") || item.method.startsWith("edit"))
    .map((item) => textOf(item.payload))
    .join("\n");

const Made = z.object({
  invite: z.object({ id: z.uuid(), profileName: z.string().nullable() }),
  botLink: z.string(),
});

async function join(telegramId: number, body: Record<string, unknown> = {}): Promise<string> {
  const response = await call("POST", "/api/accounts/invites", body);
  expect(response.status).toBe(201);
  const code = codeInLink((await json(response, Made)).botLink, "join_");
  await say(telegramId, `/start join_${code}`);
  await press(telegramId, `jn:y:${code}`);
  return String(
    (await rows(`SELECT id FROM "user" WHERE telegram_id = $1`, [telegramId]))[0]?.["id"],
  );
}

const context = (userId: string) => ({ userId, locale: "en" as const, timeZone: "Europe/Moscow" });

/** the code a call into the packages was refused with */
const codeOf = (called: Promise<unknown>): Promise<string> =>
  called.then(
    () => "done",
    (error: unknown) => (error instanceof AppError ? error.code : String(error)),
  );

const MyModules = z.object({ modules: z.array(z.object({ slug: z.string(), state: z.string() })) });
const myModules = async (): Promise<Record<string, string>> =>
  Object.fromEntries(
    (await json(await asSam("GET", "/api/modules/mine"), MyModules)).modules.map((item) => [
      item.slug,
      item.state,
    ]),
  );

const Run = z.object({ status: z.string(), errorCode: z.string().nullable() });

/** sends a message as Sam and waits for the end of its run */
async function chat(text: string): Promise<z.output<typeof Run>> {
  await api.resetLimits();
  const conversation = await json(await asSam("GET", "/api/conversations/main"), Id);
  const sent = await asSam("POST", `/api/conversations/${conversation.id}/messages`, { text });
  expect(sent.status).toBe(202);
  const { runId } = await json(sent, z.object({ runId: z.string() }));
  let run: z.output<typeof Run> = { status: "queued", errorCode: null };
  await until(async () => {
    run = await json(await asSam("GET", `/api/runs/${runId}`), Run);
    return ["completed", "failed"].includes(run.status);
  }, "the end of the run");
  return run;
}

const asked = () => fake.requests.filter((item) => item.path.endsWith("/chat/completions"));
const offeredTools = (): string =>
  JSON.stringify(z.looseObject({ tools: z.unknown() }).parse(asked().at(0)?.body).tools ?? []);

const shared = (
  monthlyRub: number,
  ...models: Array<{ role: "chat" | "image"; model: string }>
) => ({
  monthlyRub,
  monthlyTokens: DEFAULT_RIGHTS.shared.monthlyTokens,
  models: models.map((entry) => ({ ...entry, providerId })),
});

beforeAll(async () => {
  fake = startFakeOpenAi();
  web = startFakeWeb();
  api = await startApi({ worker: true, searxngUrl: web.url });
  owner = await signIn(api);
  manager = api.app.get(ModuleManager, { strict: false });
  for (const [id, trust] of [
    ["../../../modules/notes/", "builtin"],
    ["../../../modules/tasks/", "builtin"],
    ["./fixtures/draft-module/", "trusted"],
    // the one fixture with a search provider
    ["./fixtures/hub-module/", "builtin"],
  ] as const) {
    expect(await api.installModule(new URL(id, import.meta.url).pathname, trust)).toBe("active");
  }
  fake.route("/models", { data: [{ id: "model-a" }, { id: "model-b" }, { id: "painter" }] });
  const provider = await call("POST", "/api/ai/providers", {
    kind: "custom",
    name: "Acme shared",
    baseUrl: fake.url,
    apiKey: OWNER_KEY,
  });
  providerId = (await json(provider, Id)).id;
  expect((await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" })).status).toBe(
    200,
  );
  expect((await call("PUT", "/api/accounts/registration", { mode: "invite" })).status).toBe(200);
  samId = await join(SAM);
  sam = await signIn(api, { telegramId: BigInt(SAM) });
}, 240_000);

beforeEach(async () => {
  await api.resetLimits();
  api.telegram.calls.length = 0;
  fake.requests.length = 0;
  // a scripted answer nobody asked for must not reach the next test
  fake.clearScript();
  fake.clearScript();
});

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
  await web?.stop();
}, 60_000);

const Mine = z.object({
  administrator: z.boolean(),
  rights: z.record(z.string(), z.unknown()),
  sharedSpentRub: z.number(),
});

describe("a new account", () => {
  test("gets the least there is, with a small cap, and sees what it may do", async () => {
    const mine = await json(await asSam("GET", "/api/account/rights"), Mine);
    expect(mine).toMatchObject({ administrator: false, rights: DEFAULT_RIGHTS, sharedSpentRub: 0 });
    expect((await json(await call("GET", "/api/account/rights"), Mine)).administrator).toBe(true);
    expect(await myModules()).toEqual({ notes: "on", tasks: "on", hub: "on", draftbox: "denied" });
  });

  test("cannot change rights or profiles", async () => {
    for (const [method, path, body] of [
      ["PUT", `/api/accounts/${samId}/rights`, { rights: DEFAULT_RIGHTS }],
      ["POST", "/api/accounts/profiles", { name: "Mine", rights: DEFAULT_RIGHTS }],
      ["GET", "/api/accounts/profiles", undefined],
    ] as const) {
      expect(await refusal(asSam(method, path, body))).toBe("403 ADMIN_REQUIRED");
    }
  });

  test("cannot be offered a connection that is not the administrator's", async () => {
    const foreign = {
      ...DEFAULT_RIGHTS,
      shared: {
        ...DEFAULT_RIGHTS.shared,
        monthlyRub: 10,
        models: [{ role: "chat", providerId: samId, model: "m" }],
      },
    };
    expect(await refusal(call("PUT", `/api/accounts/${samId}/rights`, { rights: foreign }))).toBe(
      "400 VALIDATION_FAILED",
    );
    const uncapped = {
      ...DEFAULT_RIGHTS,
      shared: { ...DEFAULT_RIGHTS.shared, monthlyRub: 0, models: [] },
    };
    expect((await call("PUT", `/api/accounts/${samId}/rights`, { rights: uncapped })).status).toBe(
      400,
    );
  });
});

describe("modules", () => {
  test("one that is not given is not there for any way in", async () => {
    expect(await refusal(asSam("GET", "/api/m/draftbox/anything"))).toBe("403 MODULE_NOT_ALLOWED");
    expect(await refusal(asSam("GET", "/api/modules/packages/draftbox/settings"))).toBe(
      "403 MODULE_NOT_ALLOWED",
    );
    expect(await refusal(asSam("PUT", "/api/modules/mine/draftbox", { on: true }))).toBe(
      "403 MODULE_NOT_ALLOWED",
    );
    expect(await codeOf(manager.callTool("draftbox.propose", { text: "x" }, context(samId)))).toBe(
      "MODULE_NOT_ALLOWED",
    );
    expect(await count("module_draft WHERE user_id = $1", [samId])).toBe(0);
  });

  test("giving it holds from the next request, and taking it back too", async () => {
    await give({ modules: { mode: "chosen", slugs: ["draftbox"] } });
    expect(await myModules()).toEqual({
      notes: "denied",
      tasks: "denied",
      hub: "denied",
      draftbox: "on",
    });
    expect((await asSam("GET", "/api/modules/packages/draftbox/settings")).status).toBe(200);
    expect(await refusal(asSam("GET", "/api/m/notes/notes"))).toBe("403 MODULE_NOT_ALLOWED");
    await give({});
    expect(await refusal(asSam("GET", "/api/modules/packages/draftbox/settings"))).toBe(
      "403 MODULE_NOT_ALLOWED",
    );
    expect(
      await count("audit_log WHERE action = 'account.rights.update' AND result = 'success'"),
    ).toBeGreaterThan(1);
  });

  test("one switched off by its person is gone from tools, search, screens and the bot", async () => {
    await manager.callTool("hub.add", { text: "Quokka list" }, context(samId));
    const found = async () => (await asSam("GET", "/api/search?q=Quokka")).text();
    expect(await found()).toContain('"/m/hub"');

    expect((await asSam("PUT", "/api/modules/mine/notes", { on: false })).status).toBe(200);
    expect((await asSam("PUT", "/api/modules/mine/tasks", { on: false })).status).toBe(200);
    expect((await asSam("PUT", "/api/modules/mine/hub", { on: false })).status).toBe(200);
    // what the package noted in the memory of the account stays: it is the account's own file
    expect(await found()).not.toContain('"/m/hub"');
    expect(await refusal(asSam("GET", "/api/m/notes/notes"))).toBe("403 MODULE_SWITCHED_OFF");
    expect(await (await asSam("GET", "/api/module-ui")).text()).not.toContain('"notes"');
    expect(await codeOf(manager.callTool("notes.search", {}, context(samId)))).toBe(
      "MODULE_SWITCHED_OFF",
    );

    await say(SAM, "/focus 25");
    await until(
      () => heard(SAM).includes("switched this module off"),
      "the refusal of the command",
    );
    expect(await count("mod_tasks.focus_session WHERE user_id = $1", [samId])).toBe(0);
    // the administrator keeps both
    expect((await call("GET", "/api/m/notes/notes")).status).toBe(200);
  });

  test("a widget of the home screen gets nothing from it", async () => {
    const id = `own.${crypto.randomUUID()}`;
    const widget = {
      id,
      title: "Acme notes",
      everyMinutes: 15,
      sources: [{ as: "notes", tool: "notes.search", input: {} }],
      blocks: [{ type: "number", label: "Notes", value: { from: "notes", agg: "count" } }],
    };
    expect((await asSam("PUT", "/api/modules/mine/notes", { on: true })).status).toBe(200);
    const save = await asSam("PUT", "/api/home/layout", { built: [widget] });
    expect(save.status).toBe(200);
    expect((await asSam("PUT", "/api/modules/mine/notes", { on: false })).status).toBe(200);
    const data = await asSam("GET", `/api/home/widgets/${id}/data`);
    expect(await data.text()).toContain("HOME_WIDGET_SOURCE_UNAVAILABLE");
  });

  test("it hears no events and its automations and reminders stay silent", async () => {
    const instance = manager.instance("notes");
    if (!instance) throw new Error("notes is not running");
    const heardBy = spyOn(instance, "deliverEvent").mockResolvedValue(undefined);
    const event = {
      id: crypto.randomUUID(),
      type: "notes.import_requested",
      version: 1,
      userId: samId,
      actor: { type: "user" as const, id: samId },
      source: { module: "notes" },
      occurredAt: new Date(),
      payload: {},
    };
    expect(await manager.deliverEvent(event)).toEqual([]);
    const run = {
      userId: samId,
      locale: "en" as const,
      timeZone: "UTC",
      trigger: "manual" as const,
    };
    expect(await codeOf(manager.runAutomation("tasks", "any", run))).toBe("MODULE_SWITCHED_OFF");

    await rows(
      `INSERT INTO scheduled_fire (user_id, source, key, fire_at, time_zone, title)
       VALUES ($1, 'mod:notes', 'rights', now() - interval '1 second', 'UTC', 'Silent reminder')`,
      [samId],
    );
    await until(
      async () =>
        (await count("scheduled_fire WHERE key = 'rights' AND done_at IS NOT NULL")) === 1,
      "the fire to pass",
    );
    expect(await count("notification WHERE title = 'Silent reminder'")).toBe(0);

    expect((await asSam("PUT", "/api/modules/mine/notes", { on: true })).status).toBe(200);
    expect((await asSam("PUT", "/api/modules/mine/tasks", { on: true })).status).toBe(200);
    expect(await manager.deliverEvent({ ...event, id: crypto.randomUUID() })).toEqual(["notes"]);
    heardBy.mockRestore();
  });
});

const offers = async () => (await asSam("GET", "/api/ai/shared")).text();

describe("the keys of the administrator", () => {
  test("without an offered model there is no AI and no way to connect one", async () => {
    expect(await chat("hello")).toMatchObject({ status: "failed", errorCode: "AI_NOT_CONFIGURED" });
    expect(
      await refusal(
        asSam("POST", "/api/ai/providers", {
          kind: "custom",
          name: "Own",
          baseUrl: fake.url,
          apiKey: "sk-sam",
        }),
      ),
    ).toBe("403 AI_OWN_KEYS_NOT_ALLOWED");
    expect(
      await refusal(asSam("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" })),
    ).toBe("403 AI_OWN_KEYS_NOT_ALLOWED");
    expect(asked()).toHaveLength(0);
  });

  test("an offered model answers, without the key or address ever showing", async () => {
    await give({ shared: shared(100, { role: "chat", model: "model-a" }) });
    const shown = await Promise.all(
      [
        "/api/ai/providers",
        "/api/ai/roles",
        "/api/ai/shared",
        `/api/ai/providers/${providerId}/models`,
      ].map(async (path) => (await asSam("GET", path)).text()),
    );
    expect(shown.join("\n")).toContain("Acme shared");
    expect(shown.join("\n")).not.toContain(OWNER_KEY);
    expect(shown.join("\n")).not.toContain(fake.url);
    expect(shown.join("\n")).not.toContain("model-b");

    fake.script({ text: "Hi" });
    expect(await chat("hello")).toMatchObject({ status: "completed" });
    expect(JSON.stringify(asked().at(0)?.headers)).toContain(OWNER_KEY);
    expect(
      await count("ai_shared_charge WHERE user_id = $1 AND NOT open", [samId]),
    ).toBeGreaterThan(0);
    expect(await count("ai_usage WHERE user_id = $1", [samId])).toBeGreaterThan(0);
  });

  test("another model of the same connection cannot be taken, and the connection cannot be touched", async () => {
    expect(
      await refusal(asSam("PUT", "/api/ai/roles/chat", { providerId, model: "model-b" })),
    ).toBe("403 AI_SHARED_MODEL_NOT_ALLOWED");
    for (const [method, path] of [
      ["DELETE", `/api/ai/providers/${providerId}`],
      ["POST", `/api/ai/providers/${providerId}/models/refresh`],
    ] as const) {
      const status = (await asSam(method, path)).status;
      expect([403, 404]).toContain(status);
    }
    expect(await count("ai_provider WHERE id = $1", [providerId])).toBe(1);
  });

  test("hidden modules are not offered to the model and cannot be called by it", async () => {
    fake.script(
      { toolCalls: [{ name: "draftbox_propose", args: { text: "sneaked" } }] },
      { text: "Done" },
    );
    await chat("make a draft with the draftbox and note it");
    expect(offeredTools()).not.toContain("draftbox");
    expect(await count("module_draft WHERE user_id = $1", [samId])).toBe(0);
  });

  test("nor to a job that runs on schedule", async () => {
    const made = await asSam("POST", "/api/jobs", {
      title: "Digest",
      instruction: "Look into the draftbox",
      rrule: "FREQ=DAILY",
      time: "09:00",
      timeZone: "UTC",
    });
    const job = await json(made, Id);
    fake.script(
      { toolCalls: [{ name: "draftbox_propose", args: { text: "job" } }] },
      { text: "ok" },
    );
    expect((await asSam("POST", `/api/jobs/${job.id}/run`)).status).toBe(202);
    await until(
      async () =>
        (await count("job_run WHERE job_id = $1 AND finished_at IS NOT NULL", [job.id])) === 1,
      "the end of the job",
    );
    expect(offeredTools()).not.toContain("draftbox");
    expect(await count("module_draft WHERE user_id = $1", [samId])).toBe(0);
  });

  test("a spent cap stops every way of calling, and wiping own data does not give it back", async () => {
    await give({ shared: shared(0.5, { role: "chat", model: "model-a" }) });
    expect(await chat("hello")).toMatchObject({
      status: "failed",
      errorCode: "AI_SHARED_LIMIT_SPENT",
    });
    await say(SAM, "hello again");
    await until(() => heard(SAM).includes("limit on the shared keys"), "the word of the bot");
    expect(await (await asSam("GET", "/api/ai/status")).json()).toMatchObject({
      reason: "limit_shared",
    });
    expect(asked()).toHaveLength(0);

    const before = await count("ai_shared_charge WHERE user_id = $1", [samId]);
    expect(
      (await asSam("POST", "/api/data/delete", { scope: "all", confirm: "delete" })).status,
    ).toBeLessThan(300);
    await Bun.sleep(1000);
    expect(await count("ai_shared_charge WHERE user_id = $1", [samId])).toBe(before);
  });

  test("calls side by side cannot all pass under one cap", async () => {
    await rows("DELETE FROM ai_shared_charge WHERE user_id = $1", [samId]);
    await give({ shared: shared(2, { role: "chat", model: "model-a" }) });
    fake.script(...Array.from({ length: 8 }, () => ({ text: "Hi" })));
    const chats = await Promise.all(
      Array.from({ length: 4 }, async (_, index) => {
        const made = await json(await asSam("POST", "/api/conversations", {}), Id);
        const sent = await asSam("POST", `/api/conversations/${made.id}/messages`, {
          text: `at once ${index}`,
        });
        return (await json(sent, z.object({ runId: z.string() }))).runId;
      }),
    );
    await until(
      async () =>
        (await count("agent_run WHERE id = ANY($1) AND status IN ('completed','failed')", [
          chats,
        ])) === chats.length,
      "the end of the runs",
    );
    // one held amount fills the cap, so the others wait for what it really cost
    expect(
      await count("agent_run WHERE id = ANY($1) AND status = 'failed'", [chats]),
    ).toBeGreaterThan(0);
  });

  test("pictures need a right of their own", async () => {
    await give({ shared: shared(100, { role: "image", model: "painter" }) });
    expect(await offers()).not.toContain("painter");
    await give({ imageGeneration: true, shared: shared(100, { role: "image", model: "painter" }) });
    expect(await offers()).toContain("painter");
  });
});

describe("rights of their own", () => {
  test("API tokens: none without the right, and those made stop with it", async () => {
    const body = { name: "Script", permissions: { settings: "read" }, modules: [] };
    expect(await refusal(asSam("POST", "/api/tokens", body))).toBe("403 API_TOKENS_NOT_ALLOWED");
    await give({ apiTokens: true });
    const made = await asSam("POST", "/api/tokens", {
      ...body,
      permissions: { modules: "read" },
    });
    const { secret } = await json(made, z.object({ secret: z.string() }));
    const withToken = (path: string) =>
      fetch(`${api.base}${path}`, { headers: { authorization: `Bearer ${secret}` } });
    expect((await withToken("/api/m/notes/notes")).status).toBe(200);
    expect(await refusal(withToken("/api/m/draftbox/anything"))).toBe("403 MODULE_NOT_ALLOWED");
    await give({});
    expect(await refusal(withToken("/api/m/notes/notes"))).toBe("403 API_TOKENS_NOT_ALLOWED");
  });

  test("the Mini App is the same account under the same rights", async () => {
    const signed = await fetch(`${api.base}/api/auth/telegram-app`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        initData: signInitData(
          { auth_date: String(Math.floor(Date.now() / 1000)), user: JSON.stringify(person(SAM)) },
          BOT_TOKEN,
        ),
      }),
    });
    expect(signed.status).toBeLessThan(300);
    const mini = cookieOf(signed);
    expect(await refusal(call("GET", "/api/m/draftbox/anything", undefined, mini))).toBe(
      "403 MODULE_NOT_ALLOWED",
    );
  });

  test("web search: no feeds and no web tools without it", async () => {
    const feed = { slug: "acme-blog", title: "Acme Blog", url: `${web.url}/acme.xml` };
    expect(await refusal(asSam("POST", "/api/web/sources", feed))).toBe(
      "403 WEB_SEARCH_NOT_ALLOWED",
    );
    await give({ shared: shared(100, { role: "chat", model: "model-a" }) });
    fake.script({ toolCalls: [{ name: "web_search", args: { query: "x" } }] }, { text: "ok" });
    await chat("search the web for Acme news");
    expect(offeredTools()).not.toContain("web_search");
    expect(web.requests).toHaveLength(0);

    await give({ webSearch: true, shared: shared(100, { role: "chat", model: "model-a" }) });
    fake.requests.length = 0;
    fake.script({ text: "ok" });
    await chat("search the web for Acme news");
    expect(offeredTools()).toContain("web_search");
  });

  test("HTML widgets: a page of code is not pinned without the right", async () => {
    await give({});
    const page = await json(
      await asSam("POST", "/api/artifacts", {
        title: "Clock",
        content: "<p>clock</p>",
        kind: "html",
        mime: "text/html",
      }),
      Id,
    );
    expect(await refusal(asSam("POST", "/api/home/pages", { artifactId: page.id }))).toBe(
      "403 HTML_WIDGETS_NOT_ALLOWED",
    );
    await give({ htmlWidgets: true });
    expect((await asSam("POST", "/api/home/pages", { artifactId: page.id })).status).toBeLessThan(
      300,
    );
  });

  test("MCP: only by right, only by address, and never into the private network", () =>
    // the harness lets fixtures be reached, and this test is about the private network staying shut
    withProductionGuards(async () => {
      let hits = 0;
      const inside = Bun.serve({
        port: 0,
        fetch: () => {
          hits += 1;
          return new Response("inside");
        },
      });
      const local = { source: { kind: "url", url: `http://127.0.0.1:${inside.port}/mcp` } };
      expect(await refusal(asSam("POST", "/api/mcp/servers", local))).toBe(
        "403 REMOTE_MCP_NOT_ALLOWED",
      );
      await give({ remoteMcp: true });
      expect(
        await refusal(
          asSam("POST", "/api/mcp/servers", {
            source: { kind: "command", title: "Shell", command: "sh" },
          }),
        ),
      ).toBe("403 MCP_ONLY_REMOTE_ALLOWED");
      const added = await asSam("POST", "/api/mcp/servers", local);
      if (added.ok) {
        await until(
          async () =>
            (await count("mcp_server WHERE user_id = $1 AND status <> 'new'", [samId])) === 1,
          "the check of the server",
        );
        expect(await count("mcp_server WHERE user_id = $1 AND status = 'ready'", [samId])).toBe(0);
      }
      expect(hits).toBe(0);
      expect(await refusal(asSam("POST", "/api/extensions/servers", local))).toBe(
        "403 ADMIN_REQUIRED",
      );
      await inside.stop(true);
    }));
});

describe("profiles", () => {
  test("an invitation gives what the profile held when it was made", async () => {
    const family = { ...DEFAULT_RIGHTS, webSearch: true };
    const made = await call("POST", "/api/accounts/profiles", { name: "Family", rights: family });
    const profile = await json(made, Id);
    const response = await call("POST", "/api/accounts/invites", { profileId: profile.id });
    const invite = await json(response, Made);
    expect(invite.invite.profileName).toBe("Family");
    expect(
      (
        await call("PUT", `/api/accounts/profiles/${profile.id}`, {
          name: "Family",
          rights: { ...family, apiTokens: true },
        })
      ).status,
    ).toBe(200);
    const code = codeInLink(invite.botLink, "join_");
    await say(KIM, `/start join_${code}`);
    await press(KIM, `jn:y:${code}`);
    const [stored] = await rows(
      `SELECT r.rights FROM account_rights r JOIN "user" u ON u.id = r.user_id WHERE u.telegram_id = $1`,
      [KIM],
    );
    expect(stored?.["rights"]).toEqual(family);
    expect((await call("DELETE", `/api/accounts/profiles/${profile.id}`)).status).toBe(204);
  });
});
