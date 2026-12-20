import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { totpCode, totpStep } from "@mosaic/core";
import { signInitData } from "@mosaic/telegram";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import {
  type ApiHarness,
  BOT_TOKEN,
  OWNER_TELEGRAM_ID,
  postUpdate,
  PUBLIC_URL,
  signIn,
  startApi,
} from "./harness.ts";

setDefaultTimeout(60_000);

const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const NEW_TOKEN = "777000:replacement-token-of-acme-bot";

let api: ApiHarness;
let cookie = "";

const Problem = z.object({ code: z.string() });
const Connection = z.object({
  botId: z.string().nullable(),
  tokenSource: z.string(),
  mode: z.string(),
  lastError: z.object({ code: z.string() }).nullable(),
  miniApp: z.object({
    enabled: z.boolean(),
    url: z.string().nullable(),
    effectiveUrl: z.string(),
    buttons: z.boolean(),
  }),
});

const call = (method: string, path: string, body?: unknown, as = cookie): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie: as, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

const connection = async () =>
  Connection.parse(await (await call("GET", "/telegram/connection")).json());
const codeOf = async (response: Response) => Problem.parse(await response.json()).code;

let updateId = 5000;
const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, SECRET, { update_id: (updateId += 1), ...update });

const message = (from: number, extra: Record<string, unknown>) =>
  deliver({
    message: {
      message_id: updateId,
      date: 0,
      chat: { id: from, type: "private", first_name: "Alex" },
      from: { id: from, is_bot: false, first_name: "Alex", username: "alex_acme" },
      ...extra,
    },
  });

const say = (body: string, from = OWNER) =>
  message(from, {
    text: body,
    entities: body.startsWith("/")
      ? [{ type: "bot_command", offset: 0, length: body.split(" ")[0]?.length ?? 0 }]
      : [],
  });

const press = (data: string) =>
  deliver({
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from: { id: OWNER, is_bot: false, first_name: "Alex" },
      data,
      message: { message_id: 7, date: 0, chat: { id: OWNER, type: "private" }, text: "card" },
    },
  });

const Keyboard = z.object({
  reply_markup: z.object({
    inline_keyboard: z.array(
      z.array(
        z.object({
          text: z.string(),
          callback_data: z.string().optional(),
          url: z.string().optional(),
          web_app: z.object({ url: z.string() }).optional(),
        }),
      ),
    ),
  }),
});

const texts = (method = "sendMessage"): string[] =>
  (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).map((entry) =>
    textOf(entry.payload),
  );

const buttons = (method = "sendMessage") => {
  const parsed = Keyboard.safeParse(
    (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).at(-1)?.payload,
  );
  return parsed.success ? parsed.data.reply_markup.inline_keyboard.flat() : [];
};

const dataOf = (prefix: string, method = "sendMessage"): string => {
  const found = buttons(method).find((button) => button.callback_data?.startsWith(prefix));
  if (!found?.callback_data)
    throw new Error(`no button ${prefix} in ${JSON.stringify(texts(method))}`);
  return found.callback_data;
};

// an initData opens one session, so each launch of the Mini App is a second apart
let launches = 0;
const initData = (token: string): string =>
  signInitData(
    {
      auth_date: String(Math.floor(Date.now() / 1000) - (launches += 1)),
      user: JSON.stringify({ id: OWNER, first_name: "Alex" }),
    },
    token,
  );

const miniAppSignIn = (token = BOT_TOKEN): Promise<Response> =>
  fetch(`${api.base}/api/auth/telegram-app`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData: initData(token) }),
  });

const cookieOf = (response: Response): string =>
  (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";

const count = async (query: string): Promise<number> =>
  Number((await api.admin.query(`SELECT count(*)::int AS n FROM ${query}`)).rows[0]?.n);

beforeAll(async () => {
  api = await startApi();
  for (const id of ["notes", "tasks", "reminders"]) {
    const dir = new URL(`../../../modules/${id}/`, import.meta.url).pathname;
    expect(await api.installModule(dir)).toBe("active");
  }
  cookie = await signIn(api);
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

beforeEach(() => {
  api.telegram.clear();
});

describe("the connection of the bot", () => {
  test("shows where the token comes from and why a webhook is not set, never the token", async () => {
    const response = await call("GET", "/telegram/connection");
    const body = await response.text();
    expect(body).not.toContain("test-token");
    expect(Connection.parse(JSON.parse(body))).toMatchObject({
      botId: "123456",
      tokenSource: "env",
      mode: "webhook",
      lastError: { code: "TELEGRAM_WEBHOOK_NEEDS_HTTPS" },
    });
  });

  test("replacing the token needs a second-factor code", async () => {
    const setup = z.object({ secret: z.string() });
    const { secret } = setup.parse(await (await call("POST", "/security/totp/setup")).json());
    const enabled = await call("POST", "/security/totp/enable", {
      code: totpCode(secret, totpStep(new Date())),
    });
    expect(enabled.status).toBe(200);
    await api.admin.query("UPDATE session SET step_up_until = NULL");
    const refused = await call("PUT", "/telegram/token", { token: NEW_TOKEN });
    expect(await codeOf(refused)).toBe("STEP_UP_REQUIRED");
    await api.admin.query("UPDATE session SET step_up_until = now() + interval '10 minutes'");
  });

  test("a token Telegram refuses changes nothing", async () => {
    api.telegram.fail("getMe", { error_code: 401, description: "Unauthorized" });
    const refused = await call("PUT", "/telegram/token", { token: NEW_TOKEN });
    expect(await codeOf(refused)).toBe("TELEGRAM_TOKEN_REJECTED");
    expect((await connection()).tokenSource).toBe("env");
  });

  test("a good token is sealed, applied without a restart and kept out of the audit log", async () => {
    const saved = await call("PUT", "/telegram/token", { token: NEW_TOKEN });
    expect(saved.status).toBe(200);
    expect(await saved.text()).not.toContain("replacement-token");
    const stored = await api.admin.query("SELECT value::text AS v FROM app_setting");
    expect(JSON.stringify(stored.rows)).not.toContain("replacement-token");
    const audit = await api.admin.query("SELECT row_to_json(audit_log)::text AS v FROM audit_log");
    expect(JSON.stringify(audit.rows)).toContain("telegram.token.set");
    expect(JSON.stringify(audit.rows)).not.toContain("replacement-token");

    api.telegram.clear();
    await say("/help");
    expect(api.telegram.messages().at(-1)?.token).toBe(NEW_TOKEN);
    // initData is checked against the token that runs now
    expect((await miniAppSignIn(BOT_TOKEN)).status).toBe(401);
    expect((await miniAppSignIn(NEW_TOKEN)).status).toBe(204);

    expect((await call("DELETE", "/telegram/token")).status).toBe(200);
    expect(await connection()).toMatchObject({ tokenSource: "env", botId: "123456" });
  });

  test("a bot switched off receives nothing and comes back", async () => {
    expect((await call("PUT", "/telegram/mode", { mode: "off" })).status).toBe(200);
    expect((await say("/help")).status).toBe(404);
    expect(await codeOf(await call("PUT", "/telegram/mode", { mode: "webhook" }))).toBe(
      "TELEGRAM_WEBHOOK_NEEDS_HTTPS",
    );
    expect((await call("PUT", "/telegram/mode", { mode: null })).status).toBe(200);
    expect((await say("/help")).status).toBe(200);
  });

  test("the check asks Telegram, and a token of a program cannot reach the settings", async () => {
    const checked = await call("POST", "/telegram/check");
    expect(checked.status).toBe(200);
    expect(api.telegram.of("getWebhookInfo").length).toBe(1);
    const created = z
      .object({ secret: z.string() })
      .parse(
        await (
          await call("POST", "/tokens", { name: "script", permissions: { settings: "write" } })
        ).json(),
      );
    const denied = await fetch(`${api.base}/api/telegram/connection`, {
      headers: { authorization: `Bearer ${created.secret}` },
    });
    expect(await codeOf(denied)).toBe("TOKEN_SCOPE_DENIED");
  });

  test("strangers are counted without their words", async () => {
    await say("let me in, here is a secret phrase", 555);
    await say("again", 555);
    // the bot stays silent; the background sweep may still call Telegram, so only messages count
    expect(api.telegram.messages()).toHaveLength(0);
    const listed = await (await call("GET", "/telegram/strangers")).text();
    expect(listed).toContain('"telegramId":"555"');
    expect(listed).toContain('"attempts":2');
    expect(listed).not.toContain("secret phrase");
    expect((await call("DELETE", "/telegram/strangers")).status).toBe(200);
    expect(await count("telegram_stranger")).toBe(0);
  });
});

const change = (enabled: boolean) =>
  call("PUT", "/telegram/mini-app", { enabled, menuButton: true, menuLabel: "Acme hub" });

describe("the Mini App", () => {
  test("an address that is not https is refused with a reason", async () => {
    for (const url of ["http://hub.acme.test/tma", "https://alex@hub.acme.test/", "nonsense"]) {
      const refused = await call("PUT", "/telegram/mini-app/url", { url });
      expect(await codeOf(refused)).toBe("TELEGRAM_MINIAPP_URL_INVALID");
    }
  });

  test("an own address goes into the buttons, the menu button and the audit log", async () => {
    expect((await change(true)).status).toBe(200);
    const saved = await call("PUT", "/telegram/mini-app/url", {
      url: "https://app.acme.test/tma/",
    });
    expect(Connection.parse(await saved.json()).miniApp).toMatchObject({
      effectiveUrl: "https://app.acme.test/tma",
      buttons: true,
    });
    expect(api.telegram.of("setChatMenuButton").at(-1)?.payload).toMatchObject({
      chat_id: OWNER,
      menu_button: {
        type: "web_app",
        text: "Acme hub",
        web_app: { url: "https://app.acme.test/tma" },
      },
    });
    await say("/start");
    expect(buttons().some((button) => button.web_app?.url === "https://app.acme.test/tma")).toBe(
      true,
    );
    expect(await count("audit_log WHERE action = 'telegram.miniapp.url'")).toBeGreaterThan(0);
    // writes from the app's own origin are accepted
    const written = await fetch(`${api.base}/api/telegram/reconnect`, {
      method: "POST",
      headers: { cookie, origin: "https://app.acme.test" },
    });
    expect(written.status).toBe(200);
  });

  test("switched off, it offers no buttons, ends its sessions and refuses initData", async () => {
    const signedIn = await miniAppSignIn();
    expect(signedIn.status).toBe(204);
    const miniApp = cookieOf(signedIn);
    expect((await call("GET", "/auth/session", undefined, miniApp)).status).toBe(200);

    expect((await change(false)).status).toBe(200);
    expect((await call("GET", "/auth/session", undefined, miniApp)).status).toBe(401);
    // the session that came through the bot's confirmation stays
    expect((await call("GET", "/auth/session")).status).toBe(200);
    expect(await codeOf(await miniAppSignIn())).toBe("MINI_APP_DISABLED");
    expect(api.telegram.of("setChatMenuButton").at(-1)?.payload).toMatchObject({
      menu_button: { type: "commands" },
    });
    api.telegram.clear();
    await say("/start");
    expect(buttons().some((button) => button.web_app !== undefined)).toBe(false);
    const origin = await fetch(`${api.base}/api/telegram/reconnect`, {
      method: "POST",
      headers: { cookie, origin: "https://app.acme.test" },
    });
    expect(await codeOf(origin)).toBe("LOGIN_ORIGIN_REJECTED");

    expect((await change(true)).status).toBe(200);
    expect((await miniAppSignIn()).status).toBe(204);
    expect((await call("PUT", "/telegram/mini-app/url", { url: null })).status).toBe(200);
    // the default address of a local hub is http, which Telegram does not open
    expect((await connection()).miniApp).toMatchObject({
      effectiveUrl: `${PUBLIC_URL}/tma`,
      buttons: false,
    });
  });
});

describe("quick capture without a model", () => {
  test("a text is offered as a note, saved once and undone", async () => {
    await say("Ideas for the Acme launch");
    expect(texts().at(-1)).toContain("модель не выбрана");
    const choose = dataOf("cp:n:");
    api.telegram.clear();
    await press(choose);
    expect(texts("editMessageText").at(-1)).toContain("Ideas for the Acme launch");
    expect(await count("mod_notes.note")).toBe(1);
    const undo = dataOf("un:", "editMessageText");
    await press(choose);
    expect(await count("mod_notes.note")).toBe(1);
    await press(undo);
    expect(await count("mod_notes.note")).toBe(0);
    const audit = await api.admin.query(
      "SELECT action, source, actor FROM audit_log WHERE action LIKE 'tool.notes.create%' ORDER BY id",
    );
    expect(audit.rows).toEqual([
      { action: "tool.notes.create", source: "telegram", actor: "owner" },
      { action: "tool.notes.create.undo", source: "telegram", actor: "owner" },
    ]);
  });

  test("commands save at once, a reminder without a date asks for one", async () => {
    await say("/task send the report to Acme tomorrow");
    expect(texts().at(-1)).toContain("send the report to Acme");
    expect(await count("mod_tasks.task WHERE due_on IS NOT NULL")).toBe(1);

    await say("/remind water the plants");
    expect(texts().at(-1)).toContain("Когда напомнить");
    expect(await count("mod_reminders.reminder")).toBe(0);
    await say("whenever");
    expect(texts().at(-1)).toContain("Не понял дату");
    await say("через 2 часа");
    expect(texts().at(-1)).toContain("water the plants");
    expect(await count("mod_reminders.reminder")).toBe(1);

    await say("/remind stretch");
    await press(dataOf("cd:t:"));
    expect(await count("mod_reminders.reminder")).toBe(2);
  });

  test("a voice message nothing can transcribe becomes a note", async () => {
    api.telegram.addFile("voice-acme", new Uint8Array([79, 103, 103, 83]));
    await message(OWNER, {
      voice: { file_id: "voice-acme", file_unique_id: "v1", duration: 7, mime_type: "audio/ogg" },
    });
    expect(texts().join("\n")).toContain("без расшифровки");
    const note = await api.admin.query(
      "SELECT title, body FROM mod_notes.note ORDER BY created_at DESC LIMIT 1",
    );
    expect(note.rows[0]?.title).toContain("не расшифровано");
    expect(note.rows[0]?.body).toContain("voice-acme");
  });

  test("the composer saves through the api and the chat shows it with Undo", async () => {
    const options = await (await call("GET", "/capture")).json();
    expect(options).toEqual({ items: ["note", "task", "reminder"] });
    const asked = await call("POST", "/capture", { item: "reminder", text: "call Acme" });
    expect(await asked.json()).toEqual({ kind: "needs_date", title: "call Acme" });
    const saved = await call("POST", "/capture", {
      item: "reminder",
      text: "call Acme",
      at: "2099-01-01T10:00",
    });
    const result = z
      .object({ kind: z.literal("saved"), toolCallId: z.string() })
      .parse(await saved.json());
    const main = z
      .object({ id: z.string() })
      .parse(await (await call("GET", "/conversations/main")).json());
    const history = await (await call("GET", `/conversations/${main.id}/messages`)).text();
    expect(history).toContain(result.toolCallId);
    expect((await call("POST", `/tool-calls/${result.toolCallId}/undo`)).status).toBe(200);
  });
});
