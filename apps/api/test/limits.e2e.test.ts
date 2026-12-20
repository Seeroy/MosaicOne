import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { claimTurn, runsDue } from "@mosaic/agent/run-queue";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import {
  type AccountLimits,
  type AccountRights,
  AppError,
  type Database,
  DEFAULT_LIMITS,
  DEFAULT_RIGHTS,
  MIB,
  PRISMA,
  RateLimiter,
  REDIS,
  runAsSystem,
  runAsUser,
} from "@mosaic/core";
import { createCoreServices, measureModuleData } from "@mosaic/module-runtime";
import { claimUndelivered, schedule, tick } from "@mosaic/scheduler";
import { textOf } from "@mosaic/telegram/testing";
import { type FakeWeb, startFakeWeb } from "@mosaic/web-layer/testing";
import type { Redis } from "ioredis";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  codeInLink,
  json,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";

// the ceilings of an account, and what two accounts or two requests side by side tried against them (ADR-0078)

setDefaultTimeout(120_000);

const SAM = 710001;
const KIM = 710002;
const SECRET = Buffer.alloc(32).toString("base64");
const WEBHOOK = webhookSecret(SECRET);

let api: ApiHarness;
let fake: FakeOpenAi;
let web: FakeWeb;
let prisma: Database;
let owner = "";
let sam = "";
let kim = "";
let samId = "";
let kimId = "";
let ownerId = "";
let providerId = "";

const call = apiCall(
  () => api.base,
  () => owner,
);
const asSam = (method: string, path: string, body?: unknown) => call(method, path, body, sam);
const asKim = (method: string, path: string, body?: unknown) => call(method, path, body, kim);

const Problem = z.object({ code: z.string() });
const Id = z.object({ id: z.string() });
const Sent = z.object({ runId: z.string() });

const outcome = async (response: Promise<Response>): Promise<string> => {
  const answer = await response;
  if (answer.ok) return "ok";
  return `${answer.status} ${Problem.parse(await answer.json()).code}`;
};

const many = <T>(times: number, one: (index: number) => Promise<T>): Promise<T[]> =>
  Promise.all(Array.from({ length: times }, (_, index) => one(index)));

const rows = async (query: string, values: unknown[] = []): Promise<Record<string, unknown>[]> =>
  (await api.admin.query(query, values)).rows;
const number = async (query: string, values: unknown[] = []): Promise<number> =>
  Number(Object.values((await rows(query, values))[0] ?? {})[0] ?? 0);

/** the least a new account gets, with these limits and rights on top */
const give = async (
  limits: Partial<AccountLimits>,
  change: Partial<AccountRights> = {},
  userId: string = samId,
): Promise<void> => {
  const rights = { ...DEFAULT_RIGHTS, ...change, limits: { ...DEFAULT_LIMITS, ...limits } };
  expect((await call("PUT", `/api/accounts/${userId}/rights`, { rights })).status).toBe(204);
};

let updateId = 5000;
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
const heard = (chatId: number): string[] =>
  api.telegram.calls
    .filter((item) => item.payload["chat_id"] === chatId && item.method.startsWith("send"))
    .map((item) => textOf(item.payload));

const Made = z.object({ botLink: z.string() });

async function join(telegramId: number): Promise<string> {
  const response = await call("POST", "/api/accounts/invites", {});
  const code = codeInLink((await json(response, Made)).botLink, "join_");
  await say(telegramId, `/start join_${code}`);
  await press(telegramId, `jn:y:${code}`);
  return String(
    (await rows(`SELECT id FROM "user" WHERE telegram_id = $1`, [telegramId]))[0]?.["id"],
  );
}

/** the one model of the administrator, under this monthly cap */
const offered = (monthlyRub: number, monthlyTokens = 1_000_000): Partial<AccountRights> => ({
  shared: { monthlyRub, monthlyTokens, models: [{ role: "chat", providerId, model: "model-a" }] },
});

const newChat = async (cookie: string): Promise<string> =>
  (await json(await call("POST", "/api/conversations", {}, cookie), Id)).id;

const Run = z.object({ status: z.string(), errorCode: z.string().nullable() });

async function finished(runId: string): Promise<z.output<typeof Run>> {
  let run: z.output<typeof Run> = { status: "queued", errorCode: null };
  await until(async () => {
    run = await json(await asSam("GET", `/api/runs/${runId}`), Run);
    return ["completed", "failed"].includes(run.status);
  }, "the end of the run");
  return run;
}

async function chat(text: string): Promise<z.output<typeof Run>> {
  // the main conversation is never named by a model, so a scripted turn goes to the answer
  const { id } = await json(await asSam("GET", "/api/conversations/main"), Id);
  const sent = await asSam("POST", `/api/conversations/${id}/messages`, { text });
  expect(sent.status).toBe(202);
  return finished((await json(sent, Sent)).runId);
}

const Usage = z.object({
  usage: z.object({
    storage: z.object({
      files: z.number(),
      memory: z.number(),
      moduleData: z.number(),
      totalBytes: z.number(),
      quotaBytes: z.number().nullable(),
    }),
    sharedSpentTokens: z.number(),
    jobs: z.number(),
    backgroundTasks: z.number(),
  }),
});
const usageOf = async (cookie: string) =>
  (await json(await call("GET", "/api/account/rights", undefined, cookie), Usage)).usage;

const file = (title: string, bytes: number) => ({
  kind: "document",
  title,
  content: "x".repeat(bytes),
});

const JOB = {
  title: "Digest",
  instruction: "Sum up",
  rrule: "FREQ=DAILY",
  time: "09:00",
  timeZone: "UTC",
};

const TASK = { goal: "Look into Acme", doneWhen: "A summary", budgetRub: 5, timeLimitMinutes: 10 };

beforeAll(async () => {
  fake = startFakeOpenAi();
  web = startFakeWeb();
  api = await startApi({ worker: true, searxngUrl: web.url });
  prisma = api.app.get<Database>(PRISMA);
  owner = await signIn(api);
  expect(
    await api.installModule(
      new URL("../../../modules/notes/", import.meta.url).pathname,
      "builtin",
    ),
  ).toBe("active");
  fake.route("/models", { data: [{ id: "model-a" }] });
  const provider = await call("POST", "/api/ai/providers", {
    kind: "custom",
    name: "Acme shared",
    baseUrl: fake.url,
    apiKey: "sk-owner",
  });
  providerId = (await json(provider, Id)).id;
  await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" });
  await call("PUT", "/api/accounts/registration", { mode: "invite" });
  samId = await join(SAM);
  await api.resetLimits();
  kimId = await join(KIM);
  sam = await signIn(api, { telegramId: BigInt(SAM) });
  kim = await signIn(api, { telegramId: BigInt(KIM) });
  ownerId = String((await rows(`SELECT id FROM "user" WHERE role = 'administrator'`))[0]?.["id"]);
}, 240_000);

let working = true;

beforeEach(async () => {
  // an answer left over from the test before would take a scripted turn of this one
  if (working)
    await until(
      async () =>
        (await number("SELECT count(*) FROM agent_run WHERE status IN ('queued', 'running')")) ===
        0,
      "the runs of the test before",
    );
  await api.resetLimits();
  api.telegram.calls.length = 0;
  fake.requests.length = 0;
  fake.clearScript();
});

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
  await web?.stop();
}, 60_000);

describe("a new account", () => {
  test("starts with the limits of the owner's decision and sees what it used", async () => {
    expect(DEFAULT_LIMITS).toMatchObject({ storageMb: 1024, jobs: 5 });
    expect((await usageOf(sam)).storage.quotaBytes).toBe(1024 * MIB);
    expect((await usageOf(owner)).storage.quotaBytes).toBeNull();
  });

  test("only the administrator changes limits, and not past the bounds of the hub", async () => {
    const wide = { rights: { ...DEFAULT_RIGHTS, limits: { ...DEFAULT_LIMITS, jobs: 50 } } };
    expect(await outcome(asSam("PUT", `/api/accounts/${samId}/rights`, wide))).toBe(
      "403 ADMIN_REQUIRED",
    );
    const past = { rights: { ...DEFAULT_RIGHTS, limits: { ...DEFAULT_LIMITS, jobs: 51 } } };
    expect(await outcome(call("PUT", `/api/accounts/${samId}/rights`, past))).toBe(
      "400 VALIDATION_FAILED",
    );
    await give({ jobs: 4 });
    // the line is written beside the answer
    await until(
      async () =>
        (await number(
          "SELECT count(*) FROM audit_log WHERE action LIKE 'account.rights%' AND changes::text LIKE '%jobs%'",
        )) > 0,
      "the line of the audit",
    );
  });
});

describe("storage", () => {
  test("files sent side by side cannot all fit into the last of the room", async () => {
    await give({ storageMb: 1 });
    const before = (await usageOf(sam)).storage.totalBytes;
    const size = 300_000;
    const fit = Math.floor((MIB - before) / size);
    const answers = await many(8, (index) =>
      outcome(asSam("POST", "/api/artifacts", file(`at once ${index}`, size))),
    );
    expect(answers.filter((answer) => answer === "ok")).toHaveLength(fit);
    expect(new Set(answers.filter((answer) => answer !== "ok"))).toEqual(
      new Set(["507 ACCOUNT_STORAGE_FULL"]),
    );
    expect((await usageOf(sam)).storage.totalBytes).toBeLessThanOrEqual(MIB);
    expect(await number("SELECT count(*) FROM storage_hold")).toBe(0);
    // the room of one account is not that of another
    expect(await outcome(asKim("POST", "/api/artifacts", file("mine", size)))).toBe("ok");
  });

  test("a full account keeps its screens, can delete, and what it frees can be used again", async () => {
    const left = MIB - (await usageOf(sam)).storage.totalBytes;
    expect(await outcome(asSam("POST", "/api/artifacts", file("rest", left - 10)))).toBe("ok");
    expect(
      await outcome(asSam("PUT", "/api/memory/file", { path: "a.md", content: "x".repeat(100) })),
    ).toBe("507 ACCOUNT_STORAGE_FULL");
    expect((await asSam("GET", "/api/m/notes/notes")).status).toBe(200);
    expect((await asSam("GET", "/api/artifacts")).status).toBe(200);

    const listed = await json(
      await asSam("GET", "/api/artifacts"),
      z.object({ items: z.array(Id) }),
    );
    const ids = listed.items.map((item) => item.id);
    await asSam("POST", "/api/artifacts/bulk", { action: "trash", ids });
    // the trash still takes room
    expect(await outcome(asSam("POST", "/api/artifacts", file("again", 100)))).toBe(
      "507 ACCOUNT_STORAGE_FULL",
    );
    expect((await asSam("DELETE", "/api/artifacts/trash")).status).toBe(200);
    expect(await outcome(asSam("POST", "/api/artifacts", file("again", 100)))).toBe("ok");
  });

  test("one file over the size of the account is refused whatever room there is", async () => {
    await give({ storageMb: 10, fileMb: 1 });
    expect(await outcome(asSam("POST", "/api/artifacts", file("big", MIB + 1)))).toBe(
      "413 ACCOUNT_FILE_TOO_LARGE",
    );
    expect(await outcome(call("POST", "/api/artifacts", file("big", MIB + 1)))).toBe("ok");
  });

  test("what modules keep beside their tables counts, and is refused past the room", async () => {
    await give({ storageMb: 1 });
    const services = createCoreServices(prisma, {
      secret: SECRET,
      limiter: new RateLimiter(api.app.get<Redis>(REDIS)),
    });
    const refused = services.kv.set("notes", kimId, "small", "x".repeat(10));
    await expect(refused).resolves.toBeUndefined();
    await expect(services.kv.set("notes", samId, "big", "x".repeat(2 * MIB))).rejects.toMatchObject(
      { code: "ACCOUNT_STORAGE_FULL" },
    );
  });

  test("the tables of modules are counted for each account alone", async () => {
    const made = await asKim("POST", "/api/m/notes/notes", {
      title: "Acme",
      body: "y".repeat(5000),
    });
    expect(made.status).toBeLessThan(300);
    await measureModuleData({ prisma, databaseUrl: api.databaseUrl, secret: SECRET });
    const kimData = (await usageOf(kim)).storage.moduleData;
    expect(kimData).toBeGreaterThan(0);
    expect((await usageOf(sam)).storage.moduleData).toBeLessThan(kimData);
  });
});

describe("jobs and tasks", () => {
  test("jobs made side by side stop at the limit", async () => {
    await give({ jobs: 2 });
    const answers = await many(6, () => outcome(asSam("POST", "/api/jobs", JOB)));
    expect(answers.filter((answer) => answer === "ok")).toHaveLength(2);
    expect(await number("SELECT count(*) FROM job WHERE user_id = $1", [samId])).toBe(2);
    expect(await outcome(asKim("POST", "/api/jobs", JOB))).toBe("ok");
    expect((await usageOf(sam)).jobs).toBe(2);
  });

  test("background tasks started from different chats at once stop at the limit", async () => {
    await give({ backgroundTasks: 1 });
    const chats = await many(4, () => newChat(sam));
    const answers = await many(4, (index) =>
      outcome(asSam("POST", "/api/background-tasks", { ...TASK, conversationId: chats[index] })),
    );
    expect(answers.filter((answer) => answer === "ok")).toHaveLength(1);
    expect(new Set(answers.filter((answer) => answer !== "ok"))).toEqual(
      new Set(["409 BACKGROUND_LIMIT_REACHED"]),
    );
  });
});

describe("how often", () => {
  test("requests of the app: one account over its minute takes nothing from the others", async () => {
    await give({ requestsPerMinute: 60 });
    await api.resetLimits();
    const answers = await many(80, () => outcome(asSam("GET", "/api/account/rights")));
    expect(answers.filter((answer) => answer === "ok")).toHaveLength(60);
    expect(new Set(answers.filter((answer) => answer !== "ok"))).toEqual(
      new Set(["429 RATE_LIMITED"]),
    );
    expect((await asKim("GET", "/api/account/rights")).status).toBe(200);
    expect((await call("GET", "/api/account/rights")).status).toBe(200);
  });

  test("answers asked for in an hour, however many arrive at once", async () => {
    await give({ runsPerHour: 2 });
    await api.resetLimits();
    const chats = await many(5, () => newChat(sam));
    const answers = await many(5, (index) =>
      outcome(asSam("POST", `/api/conversations/${chats[index]}/messages`, { text: "hi" })),
    );
    expect(answers.filter((answer) => answer === "ok")).toHaveLength(2);
    expect(new Set(answers.filter((answer) => answer !== "ok"))).toEqual(
      new Set(["429 AGENT_RUN_RATE_LIMITED"]),
    );
    // the bot is the same account, and says which limit it is
    await give({ runsPerHour: 2 }, offered(100));
    await say(SAM, "one more");
    await until(
      () => heard(SAM).some((text) => text.includes("Too many requests to the agent")),
      "the refusal",
    );
  });

  test("the bot says once that there is too much, then keeps quiet", async () => {
    await give({ botPerMinute: 5 });
    await api.resetLimits();
    for (let index = 0; index < 12; index += 1) await say(SAM, "/start");
    await until(() => heard(SAM).length >= 6, "the answers of the bot");
    await Bun.sleep(500);
    expect(heard(SAM).filter((text) => text.includes("Too many attempts"))).toHaveLength(1);
    expect(heard(SAM)).toHaveLength(6);
    await say(KIM, "/start");
    await until(() => heard(KIM).length === 1, "the answer to another account");
  });

  test("the web of an agent has a day's worth of calls", async () => {
    await give({ webPerDay: 1 }, { webSearch: true, ...offered(100) });
    await api.resetLimits();
    fake.script(
      { toolCalls: [{ name: "web_search", args: { query: "Acme" } }] },
      { toolCalls: [{ name: "web_search", args: { query: "Acme again" } }] },
      { text: "done" },
    );
    expect(await chat("search the web for Acme news")).toMatchObject({ status: "completed" });
    const searched = JSON.stringify(web.requests);
    expect(searched).toContain("Acme");
    expect(searched).not.toContain("again");
  });

  test("a package with a web permission of its own is no way around the right", async () => {
    await give({ networkPerMinute: 2 });
    await api.resetLimits();
    const services = createCoreServices(prisma, {
      secret: SECRET,
      limiter: new RateLimiter(api.app.get<Redis>(REDIS)),
    });
    const admit = (readsWeb: boolean, userId: string) =>
      services.admitOutbound({ slug: "feeds", readsWeb }, userId).then(
        () => "ok",
        (error: unknown) => (error instanceof AppError ? error.code : String(error)),
      );
    expect(await admit(true, samId)).toBe("WEB_SEARCH_NOT_ALLOWED");
    expect(await admit(true, ownerId)).toBe("ok");
    const calls = await many(5, () => admit(false, samId));
    expect(calls.filter((answer) => answer === "ok")).toHaveLength(2);
    expect(await admit(false, kimId)).toBe("ok");
  });
});

describe("the keys of the administrator", () => {
  test("the tokens of a month are a ceiling of their own, also for calls side by side", async () => {
    await rows("DELETE FROM ai_shared_charge WHERE user_id = $1", [samId]);
    await give({}, offered(1000, 1));
    fake.script(...Array.from({ length: 8 }, () => ({ text: "Hi" })));
    const chats = await many(4, () => newChat(sam));
    const runs = await many(4, async (index) =>
      json(
        await asSam("POST", `/api/conversations/${chats[index]}/messages`, { text: "at once" }),
        Sent,
      ),
    );
    const done = await Promise.all(runs.map((run) => finished(run.runId)));
    expect(done.filter((run) => run.errorCode === "AI_SHARED_TOKENS_SPENT").length).toBeGreaterThan(
      0,
    );
    expect(await chat("later")).toMatchObject({ errorCode: "AI_SHARED_TOKENS_SPENT" });
    expect((await usageOf(sam)).sharedSpentTokens).toBeGreaterThan(0);
  });
});

const queued = async (userId: string): Promise<string> =>
  runAsUser(userId, { type: "system" }, async () => {
    const conversation = await prisma.conversation.create({ data: { userId, kind: "chat" } });
    const message = await prisma.message.create({
      data: { userId, conversationId: conversation.id, role: "user", channel: "web", text: "x" },
    });
    const run = await prisma.agentRun.create({
      data: { userId, conversationId: conversation.id, triggerMessageId: message.id },
    });
    return run.id;
  });

describe("queues of many accounts", () => {
  beforeAll(async () => {
    await api.stopWorker();
    working = false;
  });

  test("an account has no more answers written at once than it may, whoever claims them", async () => {
    await rows("UPDATE agent_run SET status = 'stopped' WHERE status IN ('queued', 'running')");
    await give({ concurrentRuns: 2 });
    const ofSam: string[] = [];
    for (let index = 0; index < 6; index += 1) ofSam.push(await queued(samId));
    const ofKim = await queued(kimId);

    const due = await runsDue(prisma);
    // the one run of the other account is not behind the whole queue of the first
    expect(due).toEqual([ofSam[0], ofKim, ofSam[1]].map(String));
    const claims = await Promise.all(ofSam.map((id) => claimTurn(prisma, id)));
    expect(claims.filter(Boolean)).toHaveLength(2);
    expect(await claimTurn(prisma, ofKim)).toBe(true);

    // runs waiting for a provider make room, but only as many again as the account may write
    const claimMore = async (): Promise<number> => {
      await rows(
        "UPDATE agent_run SET status = 'running', waiting = true WHERE user_id = $1 AND status = 'queued' AND heartbeat_at IS NOT NULL",
        [samId],
      );
      await Promise.all(ofSam.map((id) => claimTurn(prisma, id)));
      return number(
        "SELECT count(*) FROM agent_run WHERE user_id = $1 AND status = 'queued' AND heartbeat_at IS NOT NULL",
        [samId],
      );
    };
    expect(await claimMore()).toBe(2);
    expect(await claimMore()).toBe(0);
  });

  test("one account's schedule that fails, or is long, holds nobody else's back", async () => {
    const at = { at: "2026-11-01T10:00", timeZone: "UTC" };
    const now = new Date("2026-11-01T10:00:30Z");
    const put = (userId: string, source: string, key: string) =>
      runAsUser(userId, { type: "system" }, () =>
        schedule(prisma, { userId, source, key, title: key, ...at }),
      );
    await put(samId, "mod:broken", "broken");
    for (let index = 0; index < 120; index += 1) await put(samId, "mod:test", `sam ${index}`);
    await put(kimId, "mod:test", "kim");
    const failed: string[] = [];
    await tick(
      prisma,
      now,
      {},
      { "mod:broken": () => Promise.reject(new Error("broken source")) },
      (userId) => failed.push(userId),
    );
    expect(failed).toEqual([samId]);
    expect(await number("SELECT count(*) FROM notification WHERE title = 'kim'")).toBe(1);
    // without the broken row the long queue goes in batches, the other account waits for none of them
    await rows("DELETE FROM scheduled_fire WHERE source = 'mod:broken'");
    await put(kimId, "mod:test", "kim again");
    await tick(prisma, now);
    expect(await number("SELECT count(*) FROM notification WHERE title = 'kim again'")).toBe(1);
  });

  test("deliveries go round the accounts", async () => {
    await rows("UPDATE notification SET delivered_at = now() WHERE delivered_at IS NULL");
    const add = (userId: string, title: string) =>
      runAsSystem(() =>
        prisma.notification.create({ data: { userId, title, body: "", source: "test" } }),
      );
    for (let index = 0; index < 60; index += 1) await add(samId, `sam ${index}`);
    await add(kimId, "kim last");
    const claimed = await claimUndelivered(prisma, new Date());
    expect(claimed.slice(0, 2).map((item) => item.title)).toContain("kim last");
  });
});
