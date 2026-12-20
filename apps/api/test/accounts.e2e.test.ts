import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { DEFAULT_RIGHTS } from "@mosaic/core";
import { signInitData } from "@mosaic/telegram";
import { textOf } from "@mosaic/telegram/testing";
import { z } from "zod";
import { RegistrationService } from "../src/accounts/registration.service.ts";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import {
  apiCall,
  type ApiHarness,
  askToSignIn,
  BOT_TOKEN,
  codeInLink,
  confirmInBot,
  cookieOf,
  json,
  OWNER_TELEGRAM_ID,
  pollSignIn,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";

let api: ApiHarness;
let fake: FakeOpenAi;
let admin = "";

const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

const call = apiCall(
  () => api.base,
  () => admin,
);

const Problem = z.object({ code: z.string() });
const Made = z.object({
  invite: z.object({ id: z.uuid(), prefix: z.string(), state: z.string() }),
  botLink: z.string(),
  miniAppLink: z.string().nullable(),
});
const Account = z.object({
  id: z.uuid(),
  telegramId: z.string(),
  role: z.string(),
  name: z.string().nullable(),
  blockedAt: z.string().nullable(),
  invitedAs: z.string().nullable(),
  spend: z.object({ recentRub: z.number(), totalRub: z.number() }),
  volume: z.object({ messages: z.number(), storageBytes: z.number() }),
  errors: z.array(z.object({ code: z.string(), count: z.number() })),
});
const Accounts = z.object({ items: z.array(Account) });
const Id = z.object({ id: z.string() });

const rows = async (query: string, values: unknown[] = []): Promise<Record<string, unknown>[]> =>
  (await api.admin.query(query, values)).rows;
const count = async (from: string, values: unknown[] = []): Promise<number> =>
  Number((await rows(`SELECT count(*)::int AS n FROM ${from}`, values))[0]?.["n"]);

let nextUpdateId = 0;
const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, SECRET, { update_id: (nextUpdateId += 1), ...update });

const person = (id: number, language = "en") => ({
  id,
  is_bot: false,
  first_name: "Sam",
  username: `sam${id}`,
  language_code: language,
});

const say = (id: number, text: string) =>
  deliver({
    message: {
      message_id: nextUpdateId + 1,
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

/** what the bot wrote or rewrote for one chat */
const heard = (chat: number): string[] =>
  api.telegram.calls
    .filter((item) => item.method === "sendMessage" || item.method === "editMessageText")
    .filter((item) => item.payload["chat_id"] === chat)
    .map((item) => textOf(item.payload));

const invite = async (body: Record<string, unknown> = {}) => {
  const response = await call("POST", "/api/accounts/invites", body);
  expect(response.status).toBe(201);
  const made = await json(response, Made);
  return { ...made, code: codeInLink(made.botLink, "join_") };
};

const setMode = (mode: string) => call("PUT", "/api/accounts/registration", { mode });

const join = async (id: number, code: string): Promise<void> => {
  await say(id, `/start join_${code}`);
  await press(id, `jn:y:${code}`);
};

const accountOf = async (telegramId: number) =>
  (await json(await call("GET", "/api/accounts"), Accounts)).items.find(
    (item) => item.telegramId === String(telegramId),
  );

const exists = async (telegramId: number): Promise<boolean> =>
  (await count(`"user" WHERE telegram_id = $1`, [telegramId])) === 1;

const initData = (id: number, startParam?: string, token = BOT_TOKEN): string =>
  signInitData(
    {
      auth_date: String(Math.floor(Date.now() / 1000)),
      user: JSON.stringify(person(id, "ru")),
      ...(startParam !== undefined && { start_param: startParam }),
    },
    token,
  );

const post = (path: string, body: unknown): Promise<Response> =>
  fetch(`${api.base}/api/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  admin = await signIn(api);
}, 180_000);

beforeEach(async () => {
  await api.resetLimits();
  api.telegram.calls.length = 0;
});

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("registration is closed until the administrator says otherwise", () => {
  test("no invitation can be made and a stranger hears nothing", async () => {
    expect(await (await call("GET", "/api/accounts/registration")).json()).toEqual({
      mode: "closed",
      bot: true,
    });
    const refused = await call("POST", "/api/accounts/invites", {});
    expect(refused.status).toBe(409);
    expect(await json(refused, Problem)).toMatchObject({ code: "REGISTRATION_CLOSED" });
    await say(600001, "/start join_abcdefghij_KLMNOPQR-01");
    expect(heard(600001)).toEqual([]);
  });

  test("there is no open registration", async () => {
    expect((await setMode("open")).status).toBe(400);
    expect((await setMode("invite")).status).toBe(200);
  });
});

const newcomer = (id: bigint) => ({
  telegramId: id,
  username: null,
  name: "Sam",
  language: "en" as const,
});

describe("joining through the bot", () => {
  test("only the hash of a code is kept and the list never gives it back", async () => {
    const made = await invite({ label: "For Sam" });
    expect(made.botLink).toStartWith("https://t.me/mosaic_test_bot?start=join_");
    // the fake bot has no main Mini App
    expect(made.miniAppLink).toBeNull();
    const listed = await (await call("GET", "/api/accounts/invites")).text();
    expect(listed).not.toContain(made.code);
    const stored = JSON.stringify(
      await rows("SELECT * FROM invite WHERE id = $1", [made.invite.id]),
    );
    expect(stored).not.toContain(made.code);
  });

  test("the person reads what it means, agrees and gets a plain account", async () => {
    const made = await invite({ label: "For Sam" });
    await say(600002, "/start join_" + made.code);
    expect(heard(600002).at(-1)).toContain("The administrator sees");
    expect(await exists(600002)).toBe(false);

    await press(600002, `jn:y:${made.code}`);
    expect(heard(600002)).toContain("✅ The account is ready");
    const [user] = await rows(`SELECT * FROM "user" WHERE telegram_id = 600002`);
    expect(user).toMatchObject({ role: "user", language: "en", display_name: "Sam" });
    expect(await count("telegram_stranger WHERE telegram_id = 600002")).toBe(0);
    expect(
      await count("audit_log WHERE action = 'auth.register' AND user_id = $1", [user?.["id"]]),
    ).toBe(1);
    expect(await count("audit_log WHERE action = 'account.join'")).toBeGreaterThan(0);
    expect(await count("notification WHERE title = 'Новый аккаунт'")).toBeGreaterThan(0);
    expect(await accountOf(600002)).toMatchObject({ role: "user", invitedAs: "For Sam" });
  });

  test("a spent, revoked or expired invitation makes nobody", async () => {
    const once = await invite();
    await join(600003, once.code);
    await join(600004, once.code);
    expect(await exists(600003)).toBe(true);
    expect(await exists(600004)).toBe(false);
    expect(heard(600004).at(-1)).toContain("no longer works");

    const revoked = await invite();
    expect((await call("DELETE", `/api/accounts/invites/${revoked.invite.id}`)).status).toBe(204);
    await join(600005, revoked.code);
    expect(await exists(600005)).toBe(false);

    const expired = await invite();
    await rows("UPDATE invite SET expires_at = now() - interval '1 second' WHERE id = $1", [
      expired.invite.id,
    ]);
    await join(600006, expired.code);
    expect(await exists(600006)).toBe(false);
  });

  test("two people at once cannot both spend a single use", async () => {
    const made = await invite();
    const registration = api.app.get(RegistrationService);
    const origin = { source: "telegram" as const, ip: null, userAgent: null };
    const outcomes = await Promise.all(
      [600007n, 600008n, 600009n].map((id) => registration.accept(newcomer(id), made.code, origin)),
    );
    expect(outcomes.filter((outcome) => outcome === "joined")).toHaveLength(1);
    expect(await count(`"user" WHERE telegram_id IN (600007, 600008, 600009)`)).toBe(1);
  });

  test("closing registration silences the invitations that were out", async () => {
    const made = await invite();
    await setMode("closed");
    await join(600010, made.code);
    expect(heard(600010)).toEqual([]);
    expect(await exists(600010)).toBe(false);
    await setMode("invite");
  });

  test("guessing is cut off after a few tries", async () => {
    for (let i = 0; i < 14; i += 1) await say(600011, "/start join_abcdefghij_KLMNOPQR-01");
    expect(heard(600011).length).toBeLessThanOrEqual(10);
    const made = await invite();
    await say(600011, `/start join_${made.code}`);
    expect(heard(600011).join()).not.toContain("The administrator sees");
  });
});

describe("joining from the Mini App", () => {
  test("signed data with an invitation can look and then join", async () => {
    const made = await invite();
    const data = initData(600020, `join_${made.code}`);
    // looking makes nothing, and plain sign-in still refuses a stranger
    expect(await (await post("invitation", { initData: data })).json()).toEqual({ state: "open" });
    expect((await post("telegram-app", { initData: data })).status).toBe(401);
    expect(await exists(600020)).toBe(false);

    const accepted = await post("invitation/accept", { initData: data });
    expect(accepted.status).toBe(204);
    const cookie = cookieOf(accepted);
    expect(await (await call("GET", "/api/auth/account", undefined, cookie)).json()).toMatchObject({
      role: "user",
      telegramId: "600020",
    });

    const late = await post("invitation/accept", {
      initData: initData(600021, `join_${made.code}`),
    });
    expect(late.status).toBe(410);
    expect(await json(late, Problem)).toMatchObject({ code: "INVITE_INVALID" });
  });

  test("forged data and data without an invitation are the same 401", async () => {
    const made = await invite();
    for (const data of [
      initData(600022, `join_${made.code}`, "1:another-token"),
      initData(600022),
      initData(600022, "next_settings"),
    ]) {
      expect((await post("invitation", { initData: data })).status).toBe(401);
      expect((await post("invitation/accept", { initData: data })).status).toBe(401);
    }
    expect(await exists(600022)).toBe(false);
  });
});

describe("a new account", () => {
  test("reaches nothing of the administrator, neither money nor settings", async () => {
    const created = await call("POST", "/api/ai/providers", {
      kind: "custom",
      name: "Paid by the administrator",
      baseUrl: fake.url,
      apiKey: "sk-owner-secret-key-123",
    });
    const provider = await json(created, Id);
    fake.route("/models", { data: [{ id: "model-a" }] });
    await call("PUT", "/api/ai/roles/chat", { providerId: provider.id, model: "model-a" });

    await join(600030, (await invite()).code);
    const theirs = await signIn(api, { telegramId: 600030n });
    const providers = await (await call("GET", "/api/ai/providers", undefined, theirs)).text();
    expect(providers).not.toContain("Paid by the administrator");

    const main = await json(await call("GET", "/api/conversations/main", undefined, theirs), Id);
    const asked = fake.requests.length;
    await call("POST", `/api/conversations/${main.id}/messages`, { text: "Hello Acme" }, theirs);
    await until(
      async () =>
        (await count(
          `agent_run r JOIN "user" u ON u.id = r.user_id WHERE u.telegram_id = 600030 AND r.status IN ('queued', 'running')`,
        )) === 0,
      "their run to end",
    );
    expect(fake.requests.length).toBe(asked);
    expect(await count("ai_usage")).toBe(0);

    for (const path of ["/api/accounts", "/api/accounts/invites", "/api/accounts/registration"]) {
      const refused = await call("GET", path, undefined, theirs);
      expect(refused.status).toBe(403);
      expect(await json(refused, Problem)).toMatchObject({ code: "ADMIN_REQUIRED" });
    }
  });

  test("has a first run of its own, which says nothing about the installation's", async () => {
    const theirs = await signIn(api, { telegramId: 600030n });
    const Welcome = z.object({ step: z.number(), steps: z.array(z.string()), done: z.boolean() });
    const read = async (cookie?: string) =>
      json(await call("GET", "/api/welcome", undefined, cookie), Welcome);
    expect(await read(theirs)).toMatchObject({ step: 0, done: false });
    // the administrator has the wizard of the installation instead
    expect((await read()).done).toBe(true);
    const before = await (await call("GET", "/api/onboarding")).json();

    await call("PUT", "/api/welcome/progress", { step: 2 }, theirs);
    expect((await read(theirs)).step).toBe(2);
    expect((await call("POST", "/api/welcome/complete", undefined, theirs)).status).toBe(200);
    expect((await read(theirs)).done).toBe(true);
    expect(await (await call("GET", "/api/onboarding")).json()).toEqual(before);
    expect((await call("POST", "/api/onboarding/complete", undefined, theirs)).status).toBe(403);
  });

  test("shows the administrator money, amounts and error codes, never content", async () => {
    const [user] = await rows(`SELECT id FROM "user" WHERE telegram_id = 600030`);
    const id = user?.["id"];
    await rows(
      `INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens,
         reasoning_tokens, cost_rub, source) VALUES ($1, 'chat', 'model-private', 1, 0, 1, 0, 12.5, 'run:x')`,
      [id],
    );
    await rows(
      "UPDATE agent_run SET error_code = 'AI_NOT_CONFIGURED', error_detail = 'zeppelin detail' WHERE user_id = $1",
      [id],
    );
    const listed = await (await call("GET", "/api/accounts")).text();
    for (const content of ["Hello Acme", "zeppelin", "model-private"])
      expect(listed).not.toContain(content);
    const seen = await accountOf(600030);
    expect(seen?.spend).toMatchObject({ recentRub: 12.5, totalRub: 12.5 });
    expect(seen?.volume.messages).toBeGreaterThan(0);
    expect(seen?.errors).toEqual([{ code: "AI_NOT_CONFIGURED", count: expect.any(Number) }]);
  });
});

describe("blocking", () => {
  test("an administrator cannot be blocked", async () => {
    const own = await accountOf(Number(OWNER_TELEGRAM_ID));
    const refused = await call("POST", `/api/accounts/${own?.id}/block`);
    expect(refused.status).toBe(409);
    expect(await json(refused, Problem)).toMatchObject({ code: "ACCOUNT_IS_ADMINISTRATOR" });
  });

  test("takes every way in at once and stops what was waiting", async () => {
    await join(600040, (await invite()).code);
    const rights = { ...DEFAULT_RIGHTS, apiTokens: true };
    const given = await call("PUT", `/api/accounts/${(await accountOf(600040))?.id}/rights`, {
      rights,
    });
    expect(given.status).toBe(204);
    const theirs = await signIn(api, { telegramId: 600040n });
    const token = await json(
      await call("POST", "/api/tokens", { name: "Script", permissions: { usage: "read" } }, theirs),
      z.object({ secret: z.string() }),
    );
    const bearer = () =>
      fetch(`${api.base}/api/usage/summary`, {
        headers: { authorization: `Bearer ${token.secret}` },
      });
    expect((await bearer()).status).toBe(200);
    const [user] = await rows(`SELECT id FROM "user" WHERE telegram_id = 600040`);
    const id = String(user?.["id"]);
    await rows(
      `INSERT INTO push_subscription (user_id, session_id, endpoint_hash, endpoint, keys)
       SELECT user_id, id, 'hash-600040', 'sealed', 'sealed' FROM session WHERE user_id = $1 LIMIT 1`,
      [id],
    );
    const waiting = await askToSignIn(api);
    await confirmInBot(api, waiting, 600040n);

    const account = await accountOf(600040);
    const blocked = await call("POST", `/api/accounts/${account?.id}/block`);
    expect(blocked.status).toBe(200);
    expect((await json(blocked, Account)).blockedAt).not.toBeNull();

    expect((await call("GET", "/api/auth/session", undefined, theirs)).status).toBe(401);
    expect((await bearer()).status).toBe(401);
    expect(await count("push_subscription WHERE user_id = $1", [id])).toBe(0);
    expect((await pollSignIn(api, waiting)).status).toBe(403);
    expect(await count("api_token WHERE user_id = $1 AND revoked_at IS NULL", [id])).toBe(0);

    // the bot is as silent as to a stranger, and neither door opens again
    api.telegram.calls.length = 0;
    await say(600040, "/start");
    await say(600040, "Hello?");
    const again = await invite();
    await join(600040, again.code);
    expect(heard(600040)).toEqual([]);
    const data = initData(600040, `join_${again.code}`);
    expect((await post("telegram-app", { initData: data })).status).toBe(401);
    expect((await post("invitation/accept", { initData: data })).status).toBe(401);
    expect(await count("invite WHERE id = $1 AND uses = 0", [again.invite.id])).toBe(1);
    const page = await askToSignIn(api);
    await expect(confirmInBot(api, page, 600040n)).rejects.toThrow("expired");

    // what the account had queued is not done for it while it is blocked
    await rows(
      `INSERT INTO scheduled_fire (user_id, source, key, fire_at, time_zone, title)
       VALUES ($1, 'core', 'blocked.probe', now() - interval '1 minute', 'UTC', 'probe')`,
      [id],
    );
    await rows(
      `INSERT INTO notification (user_id, source, title, body) VALUES ($1, 'core', 'Blocked probe', 'x')`,
      [id],
    );
    await rows(
      `INSERT INTO scheduled_fire (user_id, source, key, fire_at, time_zone, title)
       SELECT id, 'core', 'owner.probe', now() - interval '1 minute', 'UTC', 'probe'
       FROM "user" WHERE telegram_id = $1`,
      [OWNER_TELEGRAM_ID.toString()],
    );
    await until(
      async () =>
        (await count("scheduled_fire WHERE key = 'owner.probe' AND done_at IS NOT NULL")) === 1,
      "the scheduler to pass",
    );
    await Bun.sleep(600);
    expect(await count("scheduled_fire WHERE key = 'blocked.probe' AND done_at IS NULL")).toBe(1);
    expect(heard(600040)).toEqual([]);
    expect(
      await count(
        "notification WHERE title = 'Blocked probe' AND delivered_at IS NULL AND attempts = 0",
      ),
    ).toBe(1);
    expect(await count("audit_log WHERE action = 'account.block' AND result = 'success'")).toBe(1);

    expect((await call("POST", `/api/accounts/${account?.id}/unblock`)).status).toBe(200);
    await api.resetLimits();
    expect((await call("GET", "/api/auth/session", undefined, theirs)).status).toBe(401);
    expect((await bearer()).status).toBe(401);
    expect(await signIn(api, { telegramId: 600040n })).toStartWith("mosaic_session=");
  });
});

// last in the file: it closes the worker, so that what is queued stays queued
describe("what was waiting when an account was blocked", () => {
  test("queued runs are cancelled by the block, running ones get the stop", async () => {
    await join(600050, (await invite()).code);
    const theirs = await signIn(api, { telegramId: 600050n });
    const main = await json(await call("GET", "/api/conversations/main", undefined, theirs), Id);
    await call("POST", `/api/conversations/${main.id}/messages`, { text: "Acme" }, theirs);
    const job = await json(
      await call(
        "POST",
        "/api/jobs",
        {
          title: "Acme digest",
          instruction: "Tell me what is new at Acme.",
          rrule: "FREQ=DAILY",
          time: "09:00",
          timeZone: "UTC",
        },
        theirs,
      ),
      Id,
    );
    const account = await accountOf(600050);
    const id = account?.id;
    await until(
      async () =>
        (await count("agent_run WHERE user_id = $1 AND status IN ('queued', 'running')", [id])) ===
        0,
      "the first run to end",
    );
    await api.stopWorker();
    // one run held by a worker right now, one waiting behind it
    await rows(
      "UPDATE agent_run SET status = 'running', finished_at = NULL, heartbeat_at = now() WHERE user_id = $1",
      [id],
    );
    const [queued] = await rows(
      `INSERT INTO agent_run (user_id, conversation_id, trigger_message_id)
       SELECT user_id, conversation_id, trigger_message_id FROM agent_run WHERE user_id = $1 LIMIT 1
       RETURNING id`,
      [id],
    );
    await rows("INSERT INTO job_run (user_id, job_id, trigger) VALUES ($1, $2, 'manual')", [
      id,
      job.id,
    ]);

    expect((await call("POST", `/api/accounts/${id}/block`)).status).toBe(200);
    const [stopped] = await rows("SELECT status FROM agent_run WHERE id = $1", [queued?.["id"]]);
    expect(stopped?.["status"]).toBe("stopped");
    const [run] = await rows("SELECT status, error_code FROM job_run WHERE job_id = $1", [job.id]);
    expect(run).toEqual({ status: "skipped", error_code: "ACCOUNT_BLOCKED" });
    const [noted] = await rows(
      "SELECT details FROM audit_log WHERE action = 'account.block' AND resource_id = $1",
      [id],
    );
    expect(noted?.["details"]).toMatchObject({ runs: 2 });
  });
});
