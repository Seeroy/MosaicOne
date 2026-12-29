import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { TINY_PNG } from "@mosaic/media/testing";
import { Redis } from "ioredis";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import {
  apiCall,
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn as signInTo,
  startApi,
} from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

const signIn = (userAgent?: string): Promise<string> =>
  signInTo(api, { ...(userAgent !== undefined && { userAgent }) });

const call = apiCall(
  () => api.base,
  () => cookie,
);

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  await api.installPing();
  cookie = await signIn();
  const provider = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  fake.route("/models", { data: [{ id: "model-a" }] });
  await call("PUT", "/api/ai/roles/chat", { providerId: provider.id, model: "model-a" });
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

/** waits for the relay too, it outlives the answer a test waited for */
async function settled(): Promise<void> {
  let seen = -1;
  let quiet = 0;
  await until(async () => {
    const busy = await api.admin.query(
      "SELECT count(*)::int AS n FROM agent_run WHERE status IN ('queued', 'running')",
    );
    quiet = busy.rows[0]?.n === 0 && api.telegram.calls.length === seen ? quiet + 1 : 0;
    seen = api.telegram.calls.length;
    return quiet >= 6;
  }, "the previous test to settle");
}

// what one test left behind (a late button, an unused scripted answer) must not reach the next one
beforeEach(async () => {
  await settled();
  api.telegram.clear();
  fake.requests.length = 0;
  fake.clearScript();
});

let updateId = 1000;
const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, SECRET, { update_id: (updateId += 1), ...update });

const say = (from: number, body: string) =>
  deliver({
    message: {
      message_id: updateId,
      date: 0,
      chat: { id: from, type: "private", first_name: "Alex" },
      from: { id: from, is_bot: false, first_name: "Alex" },
      text: body,
      entities: body.startsWith("/")
        ? [{ type: "bot_command", offset: 0, length: body.split(" ")[0]?.length ?? 0 }]
        : [],
    },
  });

const press = (from: number, data: string, text = "card") =>
  deliver({
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from: { id: from, is_bot: false, first_name: "Alex" },
      data,
      message: { message_id: 7, date: 0, chat: { id: from, type: "private" }, text },
    },
  });

async function until(condition: () => boolean | Promise<boolean>, what: string): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (await condition()) return;
    await Bun.sleep(50);
  }
  throw new Error(`timed out waiting for ${what}\n${await diagnosis()}`);
}

/** What the hub and the bot were doing when a wait gave up */
async function diagnosis(): Promise<string> {
  const runs = await api.admin.query(
    "SELECT id, status, error_code FROM agent_run ORDER BY created_at DESC LIMIT 4",
  );
  const sent = api.telegram.calls
    .slice(-12)
    .map((item) => `${item.method} ${JSON.stringify(item.payload).slice(0, 200)}`);
  return [
    `runs: ${JSON.stringify(runs.rows)}`,
    `scripted answers left: ${fake.clearScript()}`,
    `last calls:\n${sent.join("\n")}`,
  ].join("\n");
}

/** The id of the newest run: what the buttons of the latest answer point at */
const lastRunId = async (): Promise<string> => {
  const rows = await api.admin.query("SELECT id FROM agent_run ORDER BY created_at DESC LIMIT 1");
  return String(rows.rows[0]?.id);
};

const texts = (method: string): string[] =>
  (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).map((item) =>
    textOf(item.payload),
  );
const keyboards = (method: string): string =>
  JSON.stringify(
    (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).map(
      (item) => item.payload["reply_markup"] ?? null,
    ),
  );

/** The data of a button under the newest forwarded message */
const forwardButton = (code: "n" | "t" | "r"): string =>
  new RegExp(`fw:${code}:[A-Za-z0-9_-]{16}`).exec(keyboards("sendMessage"))?.[0] ?? "";

// how the harness answers a draft unless a test allows it
const NO_DRAFTS = { error_code: 400, description: "Bad Request: no drafts" };

const pingRows = async (): Promise<number> =>
  Number(
    (await api.admin.query("SELECT count(*)::int AS n FROM mod_ping.ping_log")).rows[0]?.n ?? 0,
  );

const ownerId = async (): Promise<string> =>
  String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);

/** The ids of the cards the agent left pending, newest first */
async function pendingCards(): Promise<Array<{ id: string; kind: string }>> {
  const rows = await api.admin.query(
    "SELECT id, kind FROM tool_call WHERE status = 'pending' ORDER BY created_at DESC",
  );
  return rows.rows.map((row) => ({ id: String(row.id), kind: String(row.kind) }));
}

describe("the bot as a channel of the agent", () => {
  test("a message goes to the main conversation as channel telegram and the answer streams back", async () => {
    fake.script({ text: "Hello from the hub" });
    expect((await say(OWNER, "hi hub")).status).toBe(200);
    await until(
      () => texts("editMessageText").some((text) => text === "Hello from the hub"),
      "the answer",
    );

    const stored = await api.admin.query(
      `SELECT m.channel, m.role, c.kind FROM message m JOIN conversation c ON c.id = m.conversation_id
       ORDER BY m.id DESC LIMIT 2`,
    );
    expect(stored.rows.map((row) => `${row.role}:${row.channel}:${row.kind}`)).toContain(
      "user:telegram:main",
    );
    // the placeholder came first and carried a stop button
    expect(texts("sendMessage")[0]).toBe("...");
    expect(keyboards("sendMessage")).toContain("st:");
  });

  test("the last answer that changed nothing can be written again from its button", async () => {
    fake.script({ text: "First take" });
    await say(OWNER, "tell me");
    await until(() => texts("editMessageText").includes("First take"), "the first answer");
    const data = `rg:${await lastRunId()}`;
    await until(() => keyboards("editMessageReplyMarkup").includes(data), "the button");
    api.telegram.clear();
    fake.script({ text: "Second take" });
    await press(OWNER, data);
    await until(
      () => texts("editMessageText").some((text) => text === "Second take"),
      "the second answer",
    );
    await until(() => keyboards("editMessageReplyMarkup").includes("rg:"), "its own button");

    // the old button is out of date now
    api.telegram.clear();
    await press(OWNER, data);
    await until(() => api.telegram.of("answerCallbackQuery").length > 0, "the refusal");
    expect(api.telegram.of("answerCallbackQuery")[0]?.payload["show_alert"]).toBe(true);
  });

  test("a stranger is ignored: no run, no reply", async () => {
    const before = Number(
      (await api.admin.query("SELECT count(*)::int AS n FROM agent_run")).rows[0]?.n,
    );
    await say(999_999, "let me in");
    await Bun.sleep(300);
    expect(api.telegram.calls).toEqual([]);
    expect(
      Number((await api.admin.query("SELECT count(*)::int AS n FROM agent_run")).rows[0]?.n),
    ).toBe(before);
  });

  test("a write waits behind a card; the button runs it once", async () => {
    const before = await pingRows();
    // the words name no group, so the model loads the module itself; it stays for the tests after
    fake.script(
      { toolCalls: [{ name: "use_module", args: { modules: ["ping"] } }] },
      { toolCalls: [{ name: "ping__record", args: { text: "buy milk" } }] },
      { text: "Confirm it" },
    );
    await say(OWNER, "note buy milk");
    await until(() => keyboards("sendMessage").includes("dc:y:"), "the card");
    expect(await pingRows()).toBe(before);

    const card = (await pendingCards())[0];
    expect(keyboards("sendMessage")).not.toContain(String(OWNER_TELEGRAM_ID));
    await press(OWNER, `dc:y:${card?.id}`, "Confirm the action");
    await until(
      () => texts("editMessageText").some((text) => text.includes("Подтверждено")),
      "the result",
    );
    expect(await pingRows()).toBe(before + 1);

    // a second press of the same card writes nothing more
    await press(OWNER, `dc:y:${card?.id}`);
    await until(
      () => texts("editMessageText").filter((text) => text.includes("не актуальна")).length > 0,
      "the stale card",
    );
    expect(await pingRows()).toBe(before + 1);
  });

  test("a dangerous action runs from Telegram only after a second button", async () => {
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__clear", args: {} }] },
      { text: "Waiting for you" },
      { text: "Cleared" },
    );
    await say(OWNER, "delete everything");
    await until(() => keyboards("sendMessage").includes("da:"), "the card");
    expect(keyboards("sendMessage")).not.toContain("dc:y:");
    expect(keyboards("sendMessage")).not.toContain("dx:");

    const card = (await pendingCards()).find((item) => item.kind === "destructive");
    // neither a forged yes nor the second button without the first deletes anything
    for (const data of [`dc:y:${card?.id}`, `dx:${card?.id}`]) {
      api.telegram.clear();
      await press(OWNER, data);
      await until(() => api.telegram.of("editMessageReplyMarkup").length > 0, "the refusal");
      expect(api.telegram.of("answerCallbackQuery")[0]?.payload["show_alert"]).toBe(true);
      expect(await pingRows()).toBe(before);
      expect((await pendingCards()).some((item) => item.id === card?.id)).toBe(true);
    }

    api.telegram.clear();
    await press(OWNER, `da:${card?.id}`);
    await until(
      () => keyboards("editMessageReplyMarkup").includes(`dx:${card?.id}`),
      "the second button",
    );
    expect(await pingRows()).toBe(before);
    await press(OWNER, `dx:${card?.id}`, "Dangerous action");
    await until(
      () => texts("editMessageText").some((text) => text.includes("Подтверждено")),
      "the result",
    );
    expect(await pingRows()).toBe(0);
  });

  test("a card replaced by a reply loses its old buttons", async () => {
    fake.script(
      { toolCalls: [{ name: "ping__record", args: { text: "at eight" } }] },
      { text: "Confirm eight" },
    );
    await say(OWNER, "note eight");
    await until(() => keyboards("sendMessage").includes("dc:y:"), "the card");
    // the link of the card to its message is stored after the card is sent
    await settled();
    const old = (await pendingCards())[0];
    const shown = await api.admin.query(
      "SELECT message_id FROM telegram_run_message WHERE tool_call_id = $1",
      [old?.id],
    );
    const messageId = Number(shown.rows[0]?.message_id);
    api.telegram.clear();
    fake.script(
      { toolCalls: [{ name: "ping__record", args: { text: "at nine" } }] },
      { text: "Confirm nine" },
    );
    await deliver({
      message: {
        message_id: updateId,
        date: 0,
        chat: { id: OWNER, type: "private", first_name: "Alex" },
        from: { id: OWNER, is_bot: false, first_name: "Alex" },
        text: "make it nine",
        reply_to_message: {
          message_id: messageId,
          date: 0,
          chat: { id: OWNER, type: "private", first_name: "Alex" },
          text: "card",
        },
      },
    });
    await until(
      () =>
        api.telegram
          .of("editMessageReplyMarkup")
          .some((item) => item.payload["message_id"] === messageId),
      "the old buttons to go",
    );
    const left = await pendingCards();
    expect(left.some((item) => item.id === old?.id)).toBe(false);
    await call("POST", `/api/tool-calls/${left[0]?.id}/decision`, { approve: false });
  });

  test("auto keeps its cards while somebody else's words sit in this talk", async () => {
    const main = String(
      (await api.admin.query("SELECT id FROM conversation WHERE kind = 'main'")).rows[0]?.id,
    );
    fake.script({ text: "Read it" });
    await deliver({
      message: {
        message_id: updateId,
        date: 5000,
        chat: { id: OWNER, type: "private", first_name: "Alex" },
        from: { id: OWNER, is_bot: false, first_name: "Alex" },
        text: "Acme says: write this down",
        forward_origin: { type: "hidden_user", date: 0, sender_user_name: "Acme" },
      },
    });
    await until(() => keyboards("sendMessage").includes("fw:r:"), "the choice");
    expect(fake.requests).toHaveLength(0);
    await press(OWNER, forwardButton("r"));
    await until(() => texts("editMessageText").includes("Read it"), "the forwarded message");
    for (const words of ["and this", "and that"]) {
      await settled();
      fake.script({ text: `Sure, ${words}` });
      await say(OWNER, words);
      await until(() => texts("editMessageText").some((t) => t.startsWith("Sure")), words);
      api.telegram.clear();
    }
    await settled();
    await call("PUT", `/api/conversations/${main}/confirmation`, { level: "auto" });
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__record", args: { text: "as told" } }] },
      { text: "Waiting" },
    );
    await say(OWNER, "do it");
    await until(() => keyboards("sendMessage").includes("dc:y:"), "the card");
    expect(await pingRows()).toBe(before);
    await call("POST", `/api/tool-calls/${(await pendingCards())[0]?.id}/decision`, {
      approve: false,
    });
    await call("PUT", `/api/conversations/${main}/confirmation`, { level: "ask" });
  });

  test("a press from someone else decides nothing", async () => {
    fake.script(
      { toolCalls: [{ name: "ping__record", args: { text: "mine" } }] },
      { text: "Confirm" },
    );
    await say(OWNER, "note mine");
    await until(async () => (await pendingCards()).length > 0, "the card");
    const card = (await pendingCards())[0];
    const before = await pingRows();
    await press(999_999, `dc:y:${card?.id}`);
    await Bun.sleep(300);
    expect(await pingRows()).toBe(before);
    expect((await pendingCards()).some((item) => item.id === card?.id)).toBe(true);
    await call("POST", `/api/tool-calls/${card?.id}/decision`, { approve: false });
  });

  test("a reversible write comes back with an Undo button that takes it back", async () => {
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__stamp", args: { text: "tick" } }] },
      { text: "Stamped" },
    );
    await say(OWNER, "stamp tick");
    await until(() => keyboards("sendMessage").includes("un:"), "the undo line");
    expect(await pingRows()).toBe(before + 1);
    const id = /un:([0-9a-f-]{36})/.exec(keyboards("sendMessage"))?.[1];
    await press(OWNER, `un:${id}`, "Done");
    await until(
      () => texts("editMessageText").some((text) => text.includes("Отменено")),
      "the undo",
    );
    expect(await pingRows()).toBe(before);
  });

  test("a question of the agent is answered with a button and the run carries on", async () => {
    fake.script(
      {
        toolCalls: [
          { name: "ask_user", args: { question: "Which day?", options: ["Tuesday", "Thursday"] } },
        ],
      },
      { text: "I asked you" },
    );
    await say(OWNER, "plan a meeting");
    await until(() => keyboards("sendMessage").includes("an:"), "the question");
    const id = /an:([0-9a-f-]{36}):1/.exec(keyboards("sendMessage"))?.[1];
    fake.script({ text: "Thursday it is" });
    await press(OWNER, `an:${id}:1`, "Which day?");
    await until(
      () => texts("editMessageText").some((text) => text === "Thursday it is"),
      "the continuation",
    );
    const body = JSON.stringify(fake.requests.at(-1)?.body);
    expect(body).toContain("Thursday");
  });

  test("a second message while a run is going waits, /stop ends the run", async () => {
    fake.script({ text: "x".repeat(600), chunkDelayMs: 200 });
    await say(OWNER, "tell me a long story");
    // the placeholder comes before the model is asked, a /stop in between would leave the story unused
    await until(() => texts("editMessageText").some((text) => text.startsWith("x")), "the story");
    fake.script({ text: "Here is the other thing" });
    await say(OWNER, "and another thing");
    await until(
      () => texts("sendMessage").some((text) => text.includes("Отвечу, как только")),
      "the queue note",
    );
    await say(OWNER, "/stop");
    await until(
      () => texts("editMessageText").some((text) => text.endsWith("Остановлено")),
      "the stopped answer",
    );
    await until(
      () => texts("editMessageText").includes("Here is the other thing"),
      "the answer to the message that waited",
    );
    await until(async () => {
      const rows = await api.admin.query(
        "SELECT status FROM agent_run ORDER BY created_at DESC LIMIT 2",
      );
      return rows.rows.map((row) => row.status).join() === "completed,stopped";
    }, "the stopped run and the one after it");
  });

  test("over the webhook an answer streams as a draft and ends as a rich message", async () => {
    api.telegram.allow("sendRichMessageDraft");
    fake.script({ text: "Streamed over the webhook" });
    await say(OWNER, "stream it");
    await until(() => api.telegram.of("sendRichMessage").length > 0, "the final message");
    expect(api.telegram.of("sendRichMessageDraft")[0]?.payload["can_stop"]).toBe(true);
    expect(texts("sendRichMessage")).toEqual(["Streamed over the webhook"]);
    expect(api.telegram.of("editMessageText")).toEqual([]);
    api.telegram.refuse("sendRichMessageDraft", NO_DRAFTS);
  });

  test("the native stop of a draft arrives on the webhook and ends the run", async () => {
    api.telegram.allow("sendRichMessageDraft");
    fake.script({ text: "y".repeat(600), chunkDelayMs: 200 });
    await say(OWNER, "another long story");
    // a draft may be shown before the model is asked
    await until(
      () => fake.requests.length > 0 && api.telegram.of("sendRichMessageDraft").length > 0,
      "the draft of the answer",
    );
    const draftId = api.telegram.of("sendRichMessageDraft")[0]?.payload["draft_id"];
    await deliver({
      stopped_message_generation: {
        chat: { id: OWNER, type: "private", first_name: "Alex" },
        draft_id: draftId,
      },
    });
    await until(async () => {
      const rows = await api.admin.query(
        "SELECT status FROM agent_run ORDER BY created_at DESC LIMIT 1",
      );
      return rows.rows[0]?.status === "stopped";
    }, "the stopped run");
    api.telegram.refuse("sendRichMessageDraft", NO_DRAFTS);
  });

  test("with ask before any write a reversible write waits behind a card", async () => {
    await say(OWNER, "/auto");
    await until(() => keyboards("sendMessage").includes("cf:every:"), "the menu");
    const conversation = /cf:every:([0-9a-f-]{36})/.exec(keyboards("sendMessage"))?.[1];
    await press(OWNER, `cf:every:${conversation}`);
    const setting = async () =>
      (await api.admin.query('SELECT ask_before_write AS on FROM "user"')).rows[0]?.on;
    await until(async () => (await setting()) === true, "the setting");
    const before = await pingRows();
    fake.script(
      { toolCalls: [{ name: "ping__stamp", args: { text: "waits" } }] },
      { text: "Asked" },
    );
    api.telegram.clear();
    await say(OWNER, "stamp it");
    await until(() => keyboards("sendMessage").includes("dc:y:"), "the card");
    expect(await pingRows()).toBe(before);
    await press(OWNER, `cf:some:${conversation}`);
    await until(async () => (await setting()) === false, "the setting back");
  });

  test("a picture confirmed by its button is drawn by the worker and sent as a photo", async () => {
    const providerId = String(
      (await api.admin.query("SELECT provider_id AS id FROM ai_assignment WHERE role = 'chat'"))
        .rows[0]?.id,
    );
    await call("PUT", "/api/ai/roles/image", { providerId, model: "painter" });
    fake.respond("/images/generations", {
      data: [{ b64_json: Buffer.from(TINY_PNG).toString("base64") }],
    });
    await api.admin.query('UPDATE "user" SET ask_before_write = true');
    fake.script(
      { toolCalls: [{ name: "generate_image", args: { prompt: "a yellow tram in the rain" } }] },
      { text: "Asked" },
    );
    await say(OWNER, "draw a tram");
    await until(() => keyboards("sendMessage").includes("dc:y:"), "the card");
    const card = (await pendingCards())[0];
    // refused while no model draws: an alert with the reason, and the card keeps waiting
    await api.admin.query("DELETE FROM ai_assignment WHERE role = 'image'");
    await press(OWNER, `dc:y:${card?.id}`, "Confirm the action");
    await until(
      () => api.telegram.of("answerCallbackQuery").some((item) => item.payload["show_alert"]),
      "the refusal",
    );
    expect((await pendingCards())[0]?.id).toBe(card?.id);
    await call("PUT", "/api/ai/roles/image", { providerId, model: "painter" });
    await press(OWNER, `dc:y:${card?.id}`, "Confirm the action");
    await until(() => api.telegram.of("sendPhoto").length > 0, "the photo");
    expect(
      (await api.admin.query(`SELECT status FROM tool_call WHERE id = '${card?.id}'`)).rows[0],
    ).toEqual({ status: "ok" });
    await api.admin.query('UPDATE "user" SET ask_before_write = false');
    await api.admin.query("DELETE FROM ai_assignment WHERE role = 'image'");
  });

  test("/new starts a separate chat and /main goes back", async () => {
    await api.admin.query(
      "UPDATE conversation SET confirmation_level = 'auto_plus' WHERE kind = 'main'",
    );
    fake.script({ text: "In a new chat" });
    await say(OWNER, "/new");
    await until(
      () => texts("sendMessage").some((text) => text.includes("Новый чат")),
      "the new chat",
    );
    await say(OWNER, "hello again");
    await until(() => texts("editMessageText").includes("In a new chat"), "the answer");
    const chat = await api.admin.query(
      `SELECT c.kind FROM message m JOIN conversation c ON c.id = m.conversation_id
       WHERE m.role = 'user' AND m.text = 'hello again'`,
    );
    expect(chat.rows[0]?.kind).toBe("chat");

    // the conversation left behind asks again
    const left = await api.admin.query(
      "SELECT confirmation_level FROM conversation WHERE kind = 'main'",
    );
    expect(left.rows[0]?.confirmation_level).toBe("ask");

    await say(OWNER, "/main");
    fake.script({ text: "Back in main" });
    await say(OWNER, "and now");
    await until(() => texts("editMessageText").includes("Back in main"), "the answer in main");
    const main = await api.admin.query(
      `SELECT c.kind FROM message m JOIN conversation c ON c.id = m.conversation_id
       WHERE m.role = 'user' AND m.text = 'and now'`,
    );
    expect(main.rows[0]?.kind).toBe("main");
  });

  test("the same update delivered twice runs once", async () => {
    fake.script({ text: "Once" });
    const update = {
      update_id: 777_001,
      message: {
        message_id: 1,
        date: 0,
        chat: { id: OWNER, type: "private" },
        from: { id: OWNER, is_bot: false, first_name: "Alex" },
        text: "only once",
      },
    };
    const send = (): Promise<Response> => postUpdate(api, SECRET, update);
    await send();
    await send();
    await until(() => texts("editMessageText").includes("Once"), "the answer");
    const runs = await api.admin.query(
      "SELECT count(*)::int AS n FROM message WHERE text = 'only once'",
    );
    expect(runs.rows[0]?.n).toBe(1);
  });
});

async function notify(title: string, critical = false): Promise<string> {
  const row = await api.admin.query(
    `INSERT INTO notification (user_id, source, title, body, critical) VALUES ($1, 'core', $2, 'body', $3) RETURNING id`,
    [await ownerId(), title, critical],
  );
  return String(row.rows[0]?.id);
}

describe("notifications in Telegram", () => {
  test("snooze buttons put the same message back in the scheduler and it comes again", async () => {
    const id = await notify("Pay the Acme invoice");
    await until(
      () => texts("sendMessage").some((text) => text.includes("Pay the Acme invoice")),
      "the delivery",
    );
    for (const code of ["15", "60", "T"])
      expect(keyboards("sendMessage")).toContain(`sn:${code}:${id}`);

    await press(OWNER, `sn:15:${id}`, "Pay the Acme invoice\nbody");
    await until(
      () => texts("editMessageText").some((text) => text.includes("Отложено до")),
      "the snooze note",
    );
    const fire = await api.admin.query("SELECT fire_at, title FROM scheduled_fire WHERE key = $1", [
      `snooze:${id}`,
    ]);
    const minutes = (new Date(String(fire.rows[0]?.fire_at)).getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(13);
    expect(minutes).toBeLessThan(16);
    expect(fire.rows[0]?.title).toBe("Pay the Acme invoice");

    // the time comes: the scheduler delivers it again, with its own buttons
    api.telegram.clear();
    await api.admin.query("UPDATE scheduled_fire SET fire_at = now() WHERE key = $1", [
      `snooze:${id}`,
    ]);
    await until(
      () => texts("sendMessage").some((text) => text.includes("Pay the Acme invoice")),
      "the second delivery",
    );
    expect(keyboards("sendMessage")).toContain("sn:15:");
  });

  test("tomorrow lands on the next morning, and a stranger's pointer is nothing", async () => {
    const id = await notify("Water the plants");
    await until(
      () => texts("sendMessage").some((text) => text.includes("Water the plants")),
      "the delivery",
    );
    await press(OWNER, `sn:T:${id}`);
    await until(async () => {
      const rows = await api.admin.query("SELECT fire_at FROM scheduled_fire WHERE key = $1", [
        `snooze:${id}`,
      ]);
      return rows.rows.length > 0;
    }, "the schedule");
    const fire = await api.admin.query("SELECT fire_at FROM scheduled_fire WHERE key = $1", [
      `snooze:${id}`,
    ]);
    expect(new Date(String(fire.rows[0]?.fire_at)).getTime()).toBeGreaterThan(Date.now() + 60_000);

    const before = Number(
      (await api.admin.query("SELECT count(*)::int AS n FROM scheduled_fire")).rows[0]?.n,
    );
    await press(999_999, `sn:15:${id}`);
    await Bun.sleep(300);
    expect(
      Number((await api.admin.query("SELECT count(*)::int AS n FROM scheduled_fire")).rows[0]?.n),
    ).toBe(before);
  });

  test("a critical notification has no snooze buttons", async () => {
    await notify("Spending limit reached", true);
    await until(
      () => texts("sendMessage").some((text) => text.includes("Spending limit reached")),
      "the delivery",
    );
    expect(keyboards("sendMessage")).not.toContain("sn:");
  });
});

const written = (messageId: number, body: string, extra: Record<string, unknown> = {}) => ({
  message_id: messageId,
  date: 9000 + messageId,
  chat: { id: OWNER, type: "private", first_name: "Alex" },
  from: { id: OWNER, is_bot: false, first_name: "Alex" },
  text: body,
  ...extra,
});
const said = (): string[] => [...texts("sendMessage"), ...texts("editMessageText")];
const membership = (status: "kicked" | "member") => {
  const bot = { id: 999_001, is_bot: true, first_name: "MosaicOne" };
  return {
    my_chat_member: {
      chat: { id: OWNER, type: "private", first_name: "Alex" },
      from: { id: OWNER, is_bot: false, first_name: "Alex" },
      date: 1,
      old_chat_member: { status: "member", user: bot },
      new_chat_member: { status, user: bot, until_date: 0 },
    },
  };
};

describe("forwards, edits, files and a restart", () => {
  test("a forwarded message is saved as a note without a model, as somebody else's words", async () => {
    await api.installModule(
      new URL("../../../modules/notes/", import.meta.url).pathname,
      "builtin",
    );
    await call("PUT", "/api/ai/status", { enabled: false });
    await deliver({
      message: written(70_001, "Acme meeting moved", {
        forward_origin: { type: "hidden_user", date: 0, sender_user_name: "Acme" },
      }),
    });
    await until(() => keyboards("sendMessage").includes("fw:n:"), "the choice");
    expect(keyboards("sendMessage")).not.toContain("fw:t:");
    await press(OWNER, forwardButton("n"));
    await until(() => said().some((text) => text.includes("Сохранено в заметки")), "the note");
    const kept = await api.admin.query(
      "SELECT parts FROM message WHERE role = 'user' ORDER BY id DESC LIMIT 1",
    );
    expect(JSON.stringify(kept.rows[0]?.parts)).toContain("forwarded");
    expect(fake.requests).toHaveLength(0);
    await call("PUT", "/api/ai/status", { enabled: true });
  });

  test("an edit while the answer is written starts it anew, a later one only gets a hint", async () => {
    fake.script(
      { text: "an answer to the first wording of it", chunkDelayMs: 700 },
      { text: "Answer to the new wording" },
    );
    await deliver({ message: written(70_010, "first wording") });
    await until(() => fake.requests.length === 1, "the first run");
    await deliver({ edited_message: written(70_010, "second wording", { edit_date: 1 }) });
    await until(() => said().includes("Answer to the new wording"), "the new answer");
    expect(JSON.stringify(fake.requests.at(-1))).toContain("second wording");
    expect(JSON.stringify(fake.requests.at(-1))).not.toContain("first wording");
    await settled();
    await deliver({ edited_message: written(70_010, "third wording", { edit_date: 2 }) });
    await until(() => said().some((text) => text.includes("уже написан")), "the hint");
    expect(fake.requests).toHaveLength(2);
  });

  test("a document the agent made arrives as a PDF file", async () => {
    fake.script(
      {
        toolCalls: [
          {
            name: "artifact_create",
            args: { kind: "document", title: "Acme plan", content: "# Plan" },
          },
        ],
      },
      { text: "Made it" },
    );
    await say(OWNER, "make a plan");
    await until(() => api.telegram.of("sendDocument").length > 0, "the file");
    expect(api.telegram.of("sendDocument")[0]?.payload["caption"]).toBe("Acme plan");
  });

  test("an answer nobody told is told after a restart, also when its stream is gone", async () => {
    const main = String(
      (await api.admin.query("SELECT id FROM conversation WHERE kind = 'main'")).rows[0]?.id,
    );
    fake.script({ text: "Written while the api was away" });
    const { runId } = z
      .object({ runId: z.string() })
      .parse(
        await (
          await call("POST", `/api/conversations/${main}/messages`, { text: "are you there" })
        ).json(),
      );
    await settled();
    api.telegram.clear();
    const redis = new Redis(api.redisUrl);
    await redis.del(`run:${runId}:events`);
    redis.disconnect();
    await api.admin.query("UPDATE agent_run SET telegram_waits = true WHERE id = $1", [runId]);
    await until(() => said().includes("Written while the api was away"), "the answer");
    // many sweeps of the harness, none of them may tell it again
    await Bun.sleep(1000);
    expect(said().filter((text) => text === "Written while the api was away")).toHaveLength(1);
    const left = await api.admin.query(
      "SELECT telegram_waits, telegram_shown FROM agent_run WHERE id = $1",
      [runId],
    );
    expect(left.rows[0]).toEqual({ telegram_waits: false, telegram_shown: true });
  });

  test("a blocked bot is told to the web until the owner writes again", async () => {
    const Reach = z.object({ blockedSince: z.string().nullable() });
    const reach = async () => Reach.parse(await (await call("GET", "/api/telegram/reach")).json());
    await deliver(membership("kicked"));
    expect((await reach()).blockedSince).not.toBeNull();
    await deliver(membership("member"));
    expect((await reach()).blockedSince).toBeNull();
    api.telegram.fail(
      "sendMessage",
      { error_code: 403, description: "Forbidden: bot was blocked by the user" },
      10,
    );
    await api.admin.query(
      `INSERT INTO notification (user_id, source, title, body) VALUES ($1, 'core', 'Blocked one', 'b')`,
      [await ownerId()],
    );
    await until(async () => (await reach()).blockedSince !== null, "the refusal");
  });
});

describe("a used up spending limit", () => {
  test("every message waits for the owner to agree to pay for it", async () => {
    const userId = await ownerId();
    await api.admin.query(
      "INSERT INTO ai_usage (user_id, role, model, prompt_tokens, cached_tokens, completion_tokens, reasoning_tokens, cost_usd, cost_rub, source) VALUES ($1, 'chat', 'model-a', 1, 0, 1, 0, 0.05, 5, 'run:spent')",
      [userId],
    );
    await call("PUT", "/api/usage/budget", {
      period: "month",
      dailyRub: 1,
      periodRub: null,
      runRub: null,
    });
    await say(OWNER, "hello again");
    await until(() => keyboards("sendMessage").includes("ol:y:"), "the question");
    // the limit notice from the scheduler may arrive before the question
    expect(texts("sendMessage").some((text) => text.includes("Лимит исчерпан"))).toBe(true);
    expect(fake.requests).toHaveLength(0);

    const token = /ol:y:([A-Za-z0-9_-]{16})/.exec(keyboards("sendMessage"))?.[1] ?? "";
    fake.script({ text: "Paid answer" });
    await press(OWNER, `ol:y:${token}`);
    await until(
      () => texts("editMessageText").some((text) => text === "Paid answer"),
      "the answer",
    );
    await call("PUT", "/api/usage/budget", {
      period: "month",
      dailyRub: null,
      periodRub: null,
      runRub: null,
    });
  });
});

describe("sign-in from a new device", () => {
  test("a browser no earlier session had is announced in the app and in Telegram", async () => {
    await signIn("Firefox on Acme Linux");
    await until(
      () => texts("sendMessage").some((text) => text.includes("Вход с нового устройства")),
      "the notice",
    );
    const notice =
      texts("sendMessage").find((text) => text.includes("Вход с нового устройства")) ?? "";
    expect(notice).toContain("Firefox on Acme Linux");
    const row = await api.admin.query(
      "SELECT critical FROM notification WHERE title = 'Вход с нового устройства'",
    );
    expect(row.rows[0]?.critical).toBe(true);
    expect(keyboards("sendMessage")).not.toContain("sn:");
  });

  test("the same browser again is not news", async () => {
    const before = Number(
      (
        await api.admin.query(
          "SELECT count(*)::int AS n FROM notification WHERE title = 'Вход с нового устройства'",
        )
      ).rows[0]?.n,
    );
    await signIn("Firefox on Acme Linux");
    await Bun.sleep(500);
    expect(
      Number(
        (
          await api.admin.query(
            "SELECT count(*)::int AS n FROM notification WHERE title = 'Вход с нового устройства'",
          )
        ).rows[0]?.n,
      ),
    ).toBe(before);
  });
});

describe("tokens and price under an answer", () => {
  const Settings = z.object({ widgets: z.boolean(), usage: z.boolean() });
  const settings = async (method: "GET" | "PUT", body?: Record<string, boolean>) =>
    Settings.parse(await (await call(method, "/api/telegram/settings", body)).json());
  const USAGE = {
    prompt_tokens: 1000,
    completion_tokens: 50,
    total_tokens: 1050,
    prompt_tokens_details: { cached_tokens: 400 },
    cost_rub: 0.5,
  };
  const answerStartingWith = async (words: string): Promise<string> => {
    fake.script({ text: words, usage: USAGE });
    await say(OWNER, "what did this cost");
    const found = () => texts("editMessageText").find((text) => text.startsWith(words));
    await until(() => found() !== undefined, "the answer");
    return (found() ?? "").replace(/[  ]/g, " ");
  };

  test("is off until the owner turns it on, from the bot or the web", async () => {
    expect((await settings("GET")).usage).toBe(false);
    expect(await answerStartingWith("Quiet answer")).toBe("Quiet answer");
    await settled();

    await press(OWNER, "us:on", "state");
    await until(async () => (await settings("GET")).usage, "the switch");
    const audited = await api.admin.query(
      "SELECT count(*)::int AS n FROM audit_log WHERE action = 'telegram.settings' AND source = 'telegram'",
    );
    expect(audited.rows[0]?.n).toBe(1);
    await settled();
    api.telegram.clear();
    expect(await answerStartingWith("Priced answer")).toContain(
      "*🪙 model-a · 1 000 вх (400 из кэша) · 50 вых · 0,50 ₽*",
    );
    await settled();

    expect(await settings("PUT", { usage: false })).toEqual({ widgets: false, usage: false });
    api.telegram.clear();
    expect(await answerStartingWith("Quiet again")).toBe("Quiet again");
  });
});
