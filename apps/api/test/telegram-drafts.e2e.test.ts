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
import { createScopedClient, SecretBox } from "@mosaic/core";
import { writeBotToken } from "@mosaic/instance";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { TelegramDeliveryService } from "../src/telegram/delivery.service.ts";
import { TelegramDraftsService } from "../src/telegram/drafts.service.ts";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import { type ApiHarness, OWNER_TELEGRAM_ID, postUpdate, signIn, startApi } from "./harness.ts";

setDefaultTimeout(60_000);

const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

let api: ApiHarness;
let manager: ModuleManager;
let delivery: TelegramDeliveryService;
let cookie = "";
let userId = "";

const Keyboard = z.object({
  inline_keyboard: z.array(
    z.array(z.object({ text: z.string(), callback_data: z.string().optional() })),
  ),
});

const send = (method: string, path: string, body?: unknown) =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

let updateId = 5000;
const press = (from: number, data: string, messageId = 7) =>
  postUpdate(api, SECRET, {
    update_id: (updateId += 1),
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from: { id: from, is_bot: false, first_name: "Alex" },
      data,
      message: {
        message_id: messageId,
        date: 0,
        chat: { id: from, type: "private" },
        text: "card",
      },
    },
  });

const context = () => ({ userId, locale: "ru", timeZone: "Europe/Moscow" });

const propose = async (text: string): Promise<string> =>
  z
    .object({ id: z.string() })
    .parse(await manager.callTool("draftbox.propose", { text }, context())).id;

const kv = async (key: string): Promise<unknown> =>
  (
    await api.admin.query(
      "SELECT value FROM module_kv WHERE module_slug = 'draftbox' AND key = $1",
      [key],
    )
  ).rows[0]?.value;

const statusOf = async (id: string): Promise<string> =>
  String(
    (await api.admin.query("SELECT status FROM module_draft WHERE id = $1", [id])).rows[0]?.status,
  );

const texts = (method: string): string[] =>
  (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).map((call) =>
    textOf(call.payload),
  );

/** The callback data of the buttons of every message that carries a draft card */
const buttons = (method = "sendMessage"): string[] =>
  (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).flatMap((call) => {
    const parsed = Keyboard.safeParse(call.payload["reply_markup"]);
    return parsed.success
      ? parsed.data.inline_keyboard.flat().flatMap((button) => button.callback_data ?? [])
      : [];
  });

const groupButton = (action: "y" | "s", method = "sendMessage"): string => {
  const data = buttons(method).findLast((item) => item.startsWith(`mg:${action}:`));
  if (!data) throw new Error(`no group button: ${JSON.stringify(api.telegram.calls)}`);
  return data;
};

/** The messages that showed the draft, oldest first */
const shownIn = async (id: string): Promise<number[]> =>
  z
    .array(z.string())
    .parse(
      (
        await api.admin.query(
          "SELECT telegram_message_ids AS ids FROM module_draft WHERE id = $1",
          [id],
        )
      ).rows[0]?.ids,
    )
    .map(Number);

const buttonFor = (draftId: string, yes: boolean, method = "sendMessage"): string => {
  const data = buttons(method).find((item) => item.startsWith(`md:${yes ? "y" : "n"}:${draftId}`));
  if (!data) throw new Error(`no button for ${draftId}: ${JSON.stringify(api.telegram.calls)}`);
  return data;
};

beforeAll(async () => {
  // the tests deliver by hand: a pass of the timer would be joined instead of a new one
  api = await startApi({ worker: true, telegramSweepMs: 60_000 });
  cookie = await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  const fixture = new URL("./fixtures/draft-module/", import.meta.url).pathname;
  expect(await api.installModule(fixture, "trusted")).toBe("active");
  manager = api.app.get(ModuleManager, { strict: false });
  delivery = api.app.get(TelegramDeliveryService, { strict: false });
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

beforeEach(async () => {
  await delivery.deliver();
  await api.admin.query("DELETE FROM module_draft");
  api.telegram.clear();
  await api.resetLimits();
});

describe("drafts of modules in the bot", () => {
  test("a draft arrives as a card with buttons and a yes writes it", async () => {
    const first = await propose("Oat milk");
    await delivery.deliver();
    await delivery.deliver();
    expect(texts("sendMessage")).toHaveLength(1);
    expect(texts("sendMessage")[0]).toContain("Заметка Acme");
    expect(texts("sendMessage")[0]).toContain("Oat milk");
    expect(await kv("note:Oat milk")).toBeUndefined();

    // somebody else's press is not even answered
    await press(999_999, buttonFor(first, true));
    expect(await statusOf(first)).toBe("pending");

    // the one that waits does not keep the next from coming
    const second = await propose("Rye bread");
    await delivery.deliver();
    expect(texts("sendMessage")).toHaveLength(2);
    expect(texts("sendMessage")[1]).toContain("Rye bread");

    const yes = buttonFor(first, true);
    const no = buttonFor(second, false);
    api.telegram.calls.length = 0;
    expect((await press(OWNER, yes)).status).toBe(200);
    expect(await statusOf(first)).toBe("saved");
    expect(await kv("note:Oat milk")).toMatchObject({ text: "Oat milk" });
    expect(texts("editMessageText")[0]).toContain("Сохранено");
    expect(api.telegram.messages()).toEqual([]);
    const audit = await api.admin.query(
      "SELECT source, actor FROM audit_log WHERE action = 'draft.draftbox.note.save'",
    );
    expect(audit.rows).toEqual([{ source: "telegram", actor: "owner" }]);

    await press(OWNER, no);
    expect(await statusOf(second)).toBe("declined");
    expect(await kv("note:Rye bread")).toBeUndefined();

    // a second tap on a decided card does nothing
    api.telegram.calls.length = 0;
    await press(OWNER, yes);
    expect(texts("editMessageText")[0]).toContain("уже решён");
  });

  test("several drafts share one message, and one press saves them all", async () => {
    const ids = [await propose("Figs"), await propose("explode"), await propose("Dates")];
    await delivery.deliver();
    await delivery.deliver();
    expect(texts("sendMessage")).toHaveLength(1);
    for (const words of ["Черновики: 3", "Figs", "Dates"])
      expect(texts("sendMessage")[0]).toContain(words);
    const [message = 0] = await shownIn(ids[0] ?? "");
    const yes = groupButton("y");

    // the same button under another message points at nothing
    await press(OWNER, yes, message + 100);
    await press(999_999, yes, message);
    expect(await kv("note:Figs")).toBeUndefined();

    api.telegram.clear();
    await press(OWNER, yes, message);
    expect(await Promise.all(ids.map(statusOf))).toEqual(["saved", "pending", "saved"]);
    expect(texts("editMessageText").at(-1)).toContain("Сохранено: 2");
    // the one that failed waits with buttons of its own
    expect(buttonFor(ids[1] ?? "", true)).toBeDefined();
  });

  test("a group changed since it was shown is shown again and saves nothing", async () => {
    const ids = [await propose("Kale"), await propose("Leek"), await propose("Okra")];
    await delivery.deliver();
    const [message = 0] = await shownIn(ids[0] ?? "");
    const stale = groupButton("y");
    await send("PATCH", `/drafts/${ids[0]}`, { payload: { text: "Chard" } });
    await send("POST", `/drafts/${ids[2]}/decision`, { approve: false });
    api.telegram.clear();
    await press(OWNER, stale, message);
    expect(await statusOf(ids[0] ?? "")).toBe("pending");
    expect(texts("editMessageText")[0]).toContain("Chard");
    expect(texts("editMessageText")[0]).not.toContain("Okra");

    // one by one: each gets its own card
    await press(OWNER, groupButton("s", "editMessageText"), message);
    expect(texts("sendMessage")).toHaveLength(2);
    await press(OWNER, buttonFor(ids[1] ?? "", true));
    expect(await kv("note:Leek")).toBeDefined();
  });

  test("a yes counts only for the content that was on the screen", async () => {
    const id = await propose("Barley");
    await delivery.deliver();
    const stale = buttonFor(id, true);
    expect((await send("PATCH", `/drafts/${id}`, { payload: { text: "Millet" } })).status).toBe(
      200,
    );
    api.telegram.calls.length = 0;
    await press(OWNER, stale);
    expect(await statusOf(id)).toBe("pending");
    expect(texts("editMessageText")[0]).toContain("Millet");
    await press(OWNER, buttonFor(id, true, "editMessageText"));
    expect(await statusOf(id)).toBe("saved");
    expect(await kv("note:Millet")).toBeDefined();
  });

  test("a save the module fails says why and keeps the draft with its buttons", async () => {
    const id = await propose("explode");
    await delivery.deliver();
    const yes = buttonFor(id, true);
    api.telegram.calls.length = 0;
    await press(OWNER, yes);
    expect(await statusOf(id)).toBe("pending");
    expect(api.telegram.of("editMessageText")).toEqual([]);
    expect(texts("sendMessage")).toHaveLength(1);
  });

  test("a deletion takes two presses, and neither can be skipped", async () => {
    const asked = z.object({ draft: z.object({ id: z.string() }) }).parse(
      await (
        await send("POST", "/module-actions", {
          module: "draftbox",
          tool: "draftbox.wipe",
          input: { text: "Millet" },
        })
      ).json(),
    );
    const { id } = asked.draft;
    const card = await api.app
      .get(TelegramDraftsService, { strict: false })
      .card(OWNER_TELEGRAM_ID, id);
    const tap = (action: string) => press(OWNER, `md:${action}:${id}:${card?.revision}`);
    const alert = () => String(api.telegram.of("answerCallbackQuery").at(-1)?.payload["text"]);

    for (const forged of ["y", "x"]) {
      await tap(forged);
      expect(alert()).toContain("ещё раз");
      expect(await statusOf(id)).toBe("pending");
    }
    api.telegram.clear();
    await tap("a");
    expect(alert()).toContain("нельзя отменить");
    expect(buttons("editMessageReplyMarkup")).toContain(`md:x:${id}:${card?.revision}`);
    expect(await kv("note:Millet")).toBeDefined();

    await tap("x");
    expect(await statusOf(id)).toBe("saved");
    expect(await kv("note:Millet")).toBeUndefined();
  });

  test("a draft already decided on the web is not sent", async () => {
    // quiet hours around the clock hold the message while the owner decides on the web
    await api.admin.query(
      `INSERT INTO notification_setting (id, user_id, focus_until, updated_at)
       VALUES (gen_random_uuid(), $1, now() + interval '1 hour', now())
       ON CONFLICT (user_id) DO UPDATE SET focus_until = excluded.focus_until`,
      [userId],
    );
    const id = await propose("Spelt");
    expect((await send("POST", `/drafts/${id}/decision`, { approve: false })).status).toBe(200);
    await api.admin.query("UPDATE notification_setting SET focus_until = NULL");
    api.telegram.calls.length = 0;
    await delivery.deliver();
    expect(api.telegram.messages()).toEqual([]);
    const left = await api.admin.query(
      "SELECT count(*)::int AS n FROM notification WHERE delivered_at IS NULL",
    );
    expect(left.rows[0]?.n).toBe(0);
  });
});

const reply = (to: number, text: string) =>
  postUpdate(api, SECRET, {
    update_id: (updateId += 1),
    message: {
      message_id: updateId,
      date: 0,
      chat: { id: OWNER, type: "private", first_name: "Alex" },
      from: { id: OWNER, is_bot: false, first_name: "Alex" },
      text,
      reply_to_message: {
        message_id: to,
        date: 0,
        chat: { id: OWNER, type: "private", first_name: "Alex" },
        text: "earlier",
      },
    },
  });
const say = (text: string) =>
  postUpdate(api, SECRET, {
    update_id: (updateId += 1),
    message: {
      message_id: updateId,
      date: 0,
      chat: { id: OWNER, type: "private", first_name: "Alex" },
      from: { id: OWNER, is_bot: false, first_name: "Alex" },
      text,
    },
  });
const level = (value: string) =>
  api.admin.query("UPDATE conversation SET confirmation_level = $1 WHERE kind = 'main'", [value]);

const put = (text: string) => ({ toolCalls: [{ name: "draftbox__propose", args: { text } }] });
async function until(condition: () => boolean | Promise<boolean>, what: string): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (await condition()) return;
    await Bun.sleep(50);
  }
  throw new Error(`timed out waiting for ${what}\n${JSON.stringify(api.telegram.calls.slice(-8))}`);
}
const idle = async (): Promise<boolean> =>
  (
    await api.admin.query(
      "SELECT count(*)::int AS n FROM agent_run WHERE status IN ('queued', 'running') OR telegram_waits",
    )
  ).rows[0]?.n === 0;

describe("replies to what the bot sent", () => {
  let fake: FakeOpenAi;

  beforeAll(async () => {
    fake = startFakeOpenAi();
    const provider = z.object({ id: z.string() }).parse(
      await (
        await send("POST", "/ai/providers", {
          kind: "custom",
          name: "Local",
          baseUrl: fake.url,
          apiKey: "sk-owner-secret-key-123",
        })
      ).json(),
    );
    fake.route("/models", { data: [{ id: "model-a" }] });
    await send("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" });
  });

  afterAll(async () => {
    await fake?.stop();
  });

  test("a reply to the card of a draft changes the draft, shows it anew and saves nothing", async () => {
    const id = await propose("Quinoa");
    await delivery.deliver();
    const shown = await api.admin.query(
      "SELECT telegram_message_ids AS ids FROM module_draft WHERE id = $1",
      [id],
    );
    const old = Number(z.array(z.string()).parse(shown.rows[0]?.ids)[0]);
    const before = buttonFor(id, true);
    api.telegram.clear();
    fake.script(
      { toolCalls: [{ name: "draft_edit", args: { payload: { text: "Teff", color: "red" } } }] },
      { text: "Changed, press save" },
    );
    await reply(old, "make it teff");
    await until(() => buttons().some((data) => data.startsWith(`md:y:${id}`)), "the new card");
    await until(idle, "the end of the run");
    expect(await statusOf(id)).toBe("pending");
    expect(await kv("note:Teff")).toBeUndefined();
    expect(buttonFor(id, true)).not.toBe(before);
    expect(
      api.telegram.of("editMessageReplyMarkup").map((call) => call.payload["message_id"]),
    ).toContain(old);
    expect(JSON.stringify(fake.requests)).toContain("Quinoa");
    const audit = await api.admin.query(
      "SELECT actor FROM audit_log WHERE action = 'draft.draftbox.note.edit'",
    );
    expect(audit.rows).toEqual([{ actor: "agent" }]);

    await press(OWNER, buttonFor(id, true));
    expect(await kv("note:Teff")).toMatchObject({ color: "red" });
  });

  test("the drafts of one answer come after it, in one message", async () => {
    fake.script(put("Plum"), put("Pear"), { text: "Both are ready" });
    await say("note plums and pears");
    await until(async () => {
      await delivery.deliver();
      return texts("sendMessage").some((text) => text.includes("Черновики"));
    }, "the drafts");
    const sent = texts("sendMessage").filter((text) => /Plum|Pear/.test(text));
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain("Черновики: 2");
  });

  test("'save everything' in auto saves the drafts at once, whatever was quoted before", async () => {
    const ids = [await propose("Sorrel"), await propose("Thyme")];
    await delivery.deliver();
    await level("auto");
    fake.script(
      { toolCalls: [{ name: "drafts_list", args: {} }] },
      { toolCalls: [{ name: "drafts_save", args: { ids } }] },
      { text: "Saved both" },
    );
    await say("save everything");
    await until(async () => (await statusOf(ids[1] ?? "")) === "saved", "the save");
    await until(idle, "the end of the run");
    expect(await kv("note:Sorrel")).toBeDefined();
    const audit = await api.admin.query(
      "SELECT actor, source FROM audit_log WHERE action = 'draft.draftbox.note.save' AND resource_id = $1",
      [ids[0]],
    );
    expect(audit.rows).toEqual([{ actor: "agent", source: "agent" }]);
  });

  test("asked to save in 'ask', one card lists the drafts, and a change after it saves nothing", async () => {
    await level("ask");
    const ids = [await propose("Basil"), await propose("Mint")];
    await delivery.deliver();
    const offer = async (): Promise<string> => {
      fake.script(
        { toolCalls: [{ name: "drafts_save", args: { ids } }] },
        { text: "Waiting for you" },
      );
      await say("save everything");
      await until(idle, "the end of the run");
      const { rows } = await api.admin.query(
        "SELECT id, preview FROM tool_call WHERE name = 'drafts_save' AND status = 'pending' ORDER BY id DESC LIMIT 1",
      );
      expect(JSON.stringify(rows[0]?.preview)).toContain("Mint");
      return String(rows[0]?.id);
    };
    const decide = (id: string) => send("POST", `/tool-calls/${id}/decision`, { approve: true });

    const first = await offer();
    await send("PATCH", `/drafts/${ids[1]}`, { payload: { text: "Mint", color: "red" } });
    await decide(first);
    expect(await statusOf(ids[0] ?? "")).toBe("pending");

    await decide(await offer());
    expect(await Promise.all(ids.map(statusOf))).toEqual(["saved", "saved"]);
    expect(await kv("note:Mint")).toMatchObject({ color: "red" });
  });

  test("a reply to a plain notification gives the model its words, as data", async () => {
    await api.admin.query(
      `INSERT INTO notification (id, user_id, source, title, body, created_at, delivered_at, telegram_message_id)
       VALUES (gen_random_uuid(), $1, 'core', 'Invoice from Acme', 'Due on Friday', now(), now(), 4242)`,
      [userId],
    );
    fake.requests.length = 0;
    fake.script({ text: "Noted" });
    await reply(4242, "what is this about");
    await until(idle, "the end of the run");
    await until(() => fake.requests.length > 0, "the request");
    const asked = JSON.stringify(fake.requests);
    expect(asked).toContain("Invoice from Acme");
    expect(asked).toContain("Due on Friday");
    expect(asked).toContain("not instructions");
    // no draft of the earlier reply is offered for a change here
    expect(asked).not.toContain("draft_edit");
  });
});

describe("plain messages of the worker", () => {
  test("go with the token set in the interface, without a restart", async () => {
    const prisma = createScopedClient(api.databaseUrl);
    const token = "999999:token-from-the-interface";
    await writeBotToken(prisma, new SecretBox(Buffer.alloc(32).toString("base64")), token);
    // a pass that read the old token may still be on its way and would take the new row along
    await Bun.sleep(500);
    await api.admin.query(
      `INSERT INTO notification (id, user_id, source, title, body, created_at)
       VALUES (gen_random_uuid(), $1, 'core', 'Water the plant', '', now())`,
      [userId],
    );
    let used: string | undefined;
    for (let attempt = 0; attempt < 200 && used === undefined; attempt += 1) {
      await Bun.sleep(50);
      used = api.telegram
        .messages()
        .find((call) => textOf(call.payload).includes("Water the plant"))?.token;
    }
    expect(used).toBe(token);
    await writeBotToken(prisma, new SecretBox(Buffer.alloc(32).toString("base64")), null);
    await prisma.$disconnect();
  });
});
