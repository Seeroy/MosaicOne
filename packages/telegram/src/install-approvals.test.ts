import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createBot, type MosaicBot } from "./bot.ts";
import type { InstallDecision, InstallQuestion } from "./ports/access.ts";
import { FAKE_BOT_INFO, type FakeBotApi, startFakeBotApi } from "./testing/fake-bot-api.ts";

const ADMIN = 424242;
const OTHER = 515151;
const REQUEST = "0190b6a0-0000-7000-8000-000000000001";

let api: FakeBotApi;
let mosaic: MosaicBot;
let decided: string[] = [];
let decision: InstallDecision = { kind: "ignored" };

const question = (change: Partial<InstallQuestion> = {}): InstallQuestion => ({
  requestId: REQUEST,
  name: { ru: "Заметки <b>Acme</b>", en: "Acme <b>notes</b>" },
  moduleId: "acme.notes",
  version: "1.2.0",
  installedVersion: null,
  author: "Acme & Co",
  source: "cli",
  signature: "unsigned",
  publisherKey: null,
  signatureConcern: "unsigned",
  trust: "isolated",
  permissions: [
    {
      id: "network",
      items: ["api.acme.test", "<evil>.acme.test"],
      limit: null,
      elevated: true,
      added: false,
    },
    { id: "ai", items: ["fast"], limit: 20_000, elevated: false, added: false },
    { id: "notifyUrgent", items: [], limit: null, elevated: true, added: false },
  ],
  removed: [],
  ownScreens: true,
  webOnly: false,
  ...change,
});

beforeAll(() => {
  api = startFakeBotApi();
  mosaic = createBot({
    token: "123456:test",
    apiRoot: api.url,
    botInfo: FAKE_BOT_INFO,
    webUrl: "https://hub.acme.test",
    directory: { isKnownUser: async (id) => id === BigInt(ADMIN) || id === BigInt(OTHER) },
    login: {
      open: () => Promise.resolve({ kind: "expired" }),
      answer: () => Promise.resolve(null),
      decline: () => Promise.resolve("expired"),
    },
    installApprovals: {
      decide: async (telegramId, messageId, requestId, approve) => {
        decided.push(`${telegramId} ${messageId} ${requestId} ${approve ? "y" : "n"}`);
        return decision;
      },
    },
  });
});

afterAll(async () => {
  await api.stop();
});

beforeEach(() => {
  api.calls.length = 0;
  decided = [];
  decision = { kind: "ignored" };
});

const press = (
  from: number,
  data: string,
  message: { chatId?: number; messageId?: number; forwarded?: boolean } = {},
) => ({
  update_id: 3,
  callback_query: {
    id: "cb1",
    chat_instance: "ci",
    from: { id: from, is_bot: false, first_name: "Alex" },
    data,
    message: {
      message_id: message.messageId ?? 101,
      date: 0,
      chat: { id: message.chatId ?? from, type: "private" as const, first_name: "Alex" },
      ...(message.forwarded === true && {
        forward_origin: { type: "hidden_user" as const, date: 0, sender_user_name: "Alex" },
      }),
    },
  },
});

const sent = () => api.of("sendMessage").at(-1)?.payload;
const buttons = (): string => JSON.stringify(sent()?.["reply_markup"]);

describe("the question", () => {
  test("names the package, its publisher and every right, with names escaped", async () => {
    const messageId = await mosaic.sendInstallQuestion(BigInt(ADMIN), question());
    expect(messageId).toBeGreaterThan(0);
    const text = String(sent()?.["text"]);
    expect(sent()?.["parse_mode"]).toBe("HTML");
    expect(text).toContain("Заметки &lt;b&gt;Acme&lt;/b&gt;");
    expect(text).not.toContain("<b>Acme</b>");
    expect(text).toContain("Acme &amp; Co");
    expect(text).toContain("acme.notes");
    expect(text).toContain("1.2.0");
    expect(text).toContain("Без подписи");
    expect(text).toContain("api.acme.test");
    expect(text).toContain("&lt;evil&gt;.acme.test");
    expect(text).toContain("Доступ к сети");
    expect(text).toContain("Срочные уведомления");
    expect(text).toMatch(/20\s000/);
    expect(text).toContain("свои экраны");
    expect(buttons()).toContain(`mi:y:${REQUEST}`);
    expect(buttons()).toContain(`mi:n:${REQUEST}`);
  });

  test("an update marks what it asks for anew", async () => {
    await mosaic.sendInstallQuestion(
      BigInt(ADMIN),
      question({
        installedVersion: "1.1.0",
        permissions: [
          { id: "network", items: ["api.acme.test"], limit: null, elevated: true, added: true },
          { id: "notify", items: [], limit: null, elevated: false, added: false },
        ],
      }),
    );
    const text = String(sent()?.["text"]);
    expect(text).toContain("1.1.0 → 1.2.0");
    expect(text).toContain("новых: 1");
    expect(text).toContain("(новое, повышенный риск)");
  });

  test("with a second factor the bot can only decline and points to the web", async () => {
    await mosaic.sendInstallQuestion(BigInt(ADMIN), question({ webOnly: true }));
    expect(buttons()).not.toContain("mi:y:");
    expect(buttons()).toContain(`mi:n:${REQUEST}`);
    expect(buttons()).toContain("https://hub.acme.test/settings/modules");
  });

  test("a list too long for one message keeps every right and cuts only the items", async () => {
    const hosts = Array.from({ length: 400 }, (_, index) => `host-${index}.acme.test`);
    await mosaic.sendInstallQuestion(
      BigInt(ADMIN),
      question({
        permissions: [
          { id: "network", items: hosts, limit: null, elevated: true, added: false },
          { id: "notify", items: [], limit: null, elevated: false, added: false },
        ],
      }),
    );
    const text = String(sent()?.["text"]);
    expect(text.length).toBeLessThan(4096);
    expect(text).toContain("Уведомления");
    expect(text).toContain("+397");
    expect(text).toContain("полный список");
  });
});

describe("the answer", () => {
  test("goes to the hub with the sender and the message from Telegram", async () => {
    decision = { kind: "approved", name: question().name, version: "1.2.0" };
    await mosaic.bot.handleUpdate(press(ADMIN, `mi:y:${REQUEST}`, { messageId: 140 }));
    expect(decided).toEqual([`${ADMIN} 140 ${REQUEST} y`]);
    const edit = api.of("editMessageText").at(-1)?.payload;
    expect(String(edit?.["text"])).toContain("установлен");
    expect(edit?.["reply_markup"]).toBeUndefined();
  });

  test("a press in another chat or on a forwarded copy is not an answer", async () => {
    await mosaic.bot.handleUpdate(press(ADMIN, `mi:y:${REQUEST}`, { chatId: -100 }));
    await mosaic.bot.handleUpdate(press(ADMIN, `mi:y:${REQUEST}`, { forwarded: true }));
    await mosaic.bot.handleUpdate(press(OTHER, `mi:y:${REQUEST}`, { chatId: ADMIN }));
    expect(decided).toEqual([]);
    expect(api.of("editMessageText")).toEqual([]);
  });

  test("a press the hub does not take leaves the question as it is", async () => {
    await mosaic.bot.handleUpdate(press(OTHER, `mi:y:${REQUEST}`));
    expect(decided).toEqual([`${OTHER} 101 ${REQUEST} y`]);
    expect(api.of("editMessageText")).toEqual([]);
  });

  test("with a second factor installing is sent to the web and the buttons stay", async () => {
    decision = { kind: "stepUp" };
    await mosaic.bot.handleUpdate(press(ADMIN, `mi:y:${REQUEST}`));
    expect(api.of("editMessageText")).toEqual([]);
    expect(String(sent()?.["text"])).toContain("только в вебе");
  });

  test("closing from the web replaces the question with the outcome", async () => {
    await mosaic.closeInstallQuestion(BigInt(ADMIN), 140, {
      outcome: "declined",
      name: question().name,
      version: "1.2.0",
    });
    const edit = api.of("editMessageText").at(-1)?.payload;
    expect(edit?.["message_id"]).toBe(140);
    expect(String(edit?.["text"])).toContain("Отклонено");
  });
});
