import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createBot, type MosaicBot, ALLOWED_UPDATES } from "./bot.ts";
import type { JoinOffer, JoinOutcome, LoginAnswer, LoginOpened } from "./ports/access.ts";
import { FAKE_BOT_INFO, type FakeBotApi, startFakeBotApi } from "./testing/fake-bot-api.ts";

const OWNER = 424242;
const CHALLENGE = "01a227a9-c540-750d-9497-9565d6a3dca6";
const CODE = "abcdefghij_KLMNOPQR-01";

let api: FakeBotApi;
let mosaic: MosaicBot;
let asked: string[] = [];
let opened: LoginOpened;
let answered: LoginAnswer | null = null;
let declined: "ok" | "expired" = "ok";
let offered: JoinOffer = "offer";
let accepted: JoinOutcome = "joined";

beforeAll(() => {
  api = startFakeBotApi();
  mosaic = createBot({
    token: "123456:test",
    apiRoot: api.url,
    botInfo: FAKE_BOT_INFO,
    webUrl: "https://hub.acme.test",
    miniApp: () => "https://hub.acme.test/tma",
    directory: { isKnownUser: async (id) => id === BigInt(OWNER) },
    login: {
      open: async (telegramId, link) => {
        asked.push(`open ${telegramId} ${link}`);
        return opened;
      },
      answer: async (telegramId, code) => {
        asked.push(`answer ${telegramId} ${code}`);
        return answered;
      },
      decline: async (telegramId, challengeId) => {
        asked.push(`decline ${telegramId} ${challengeId}`);
        return declined;
      },
    },
    join: {
      offer: async (telegramId, code) => {
        asked.push(`offer ${telegramId} ${code}`);
        return offered;
      },
      accept: async (newcomer, code) => {
        asked.push(`accept ${newcomer.telegramId} ${newcomer.language} ${code}`);
        return accepted;
      },
    },
  });
});

afterAll(async () => {
  await api.stop();
});

beforeEach(() => {
  api.calls.length = 0;
  asked = [];
  opened = {
    kind: "opened",
    challengeId: CHALLENGE,
    ip: "203.0.113.7",
    userAgent: "<script>alert(1)</script>",
  };
  answered = { kind: "confirmed" };
  declined = "ok";
  offered = "offer";
  accepted = "joined";
});

const message = (from: number, text: string) => ({
  update_id: 1,
  message: {
    message_id: 1,
    date: 0,
    chat: { id: from, type: "private" as const, first_name: "Alex" },
    from: { id: from, is_bot: false, first_name: "Alex" },
    text,
    entities: text.startsWith("/")
      ? [{ type: "bot_command" as const, offset: 0, length: text.split(" ")[0]?.length ?? 0 }]
      : [],
  },
});

const press = (from: number, data: string) => ({
  update_id: 2,
  callback_query: {
    id: "cb1",
    chat_instance: "ci",
    from: { id: from, is_bot: false, first_name: "Alex" },
    data,
    message: {
      message_id: 7,
      date: 0,
      chat: { id: from, type: "private" as const, first_name: "Alex" },
    },
  },
});

const sentTexts = (): string[] =>
  api.calls
    .filter((item) => item.method === "sendMessage" || item.method === "editMessageText")
    .map((item) => String(item.payload["text"]));

describe("access", () => {
  test("a stranger gets no reply at all", async () => {
    for (const text of ["/start", `/start login_${CODE}`, "123456", "/start join_short"])
      await mosaic.bot.handleUpdate(message(777, text));
    await mosaic.bot.handleUpdate(press(777, `lg:n:${CHALLENGE}`));
    expect(api.calls).toEqual([]);
    expect(asked).toEqual([]);
  });

  test("in a group even the owner gets silence", async () => {
    const group = { id: -100, type: "group" as const, title: "Acme" };
    const start = message(OWNER, "/start");
    const confirm = press(OWNER, `lg:n:${CHALLENGE}`);
    await mosaic.bot.handleUpdate({ ...start, message: { ...start.message, chat: group } });
    await mosaic.bot.handleUpdate({
      ...confirm,
      callback_query: {
        ...confirm.callback_query,
        message: { ...confirm.callback_query.message, chat: group },
      },
    });
    expect(api.calls).toEqual([]);
    expect(asked).toEqual([]);
  });

  test("the owner gets the start message with a Mini App button", async () => {
    await mosaic.bot.handleUpdate(message(OWNER, "/start"));
    const call = api.calls.find((item) => item.method === "sendMessage");
    expect(JSON.stringify(call?.payload)).toContain("https://hub.acme.test");
  });
});

test("the updates a widget button and the stop of a draft arrive in are asked for", () => {
  expect(ALLOWED_UPDATES).toContain("widget_query");
  expect(ALLOWED_UPDATES).toContain("stopped_message_generation");
});

describe("sign-in confirmation", () => {
  test("opening the link shows where the page is, escaped, and only a way to refuse", async () => {
    await mosaic.bot.handleUpdate(message(OWNER, `/start login_${CODE}`));
    expect(asked).toEqual([`open ${OWNER} ${CODE}`]);
    const sent = api.calls.find((item) => item.method === "sendMessage");
    const text = String(sent?.payload["text"]);
    expect(text).toContain("&lt;script&gt;");
    expect(text).not.toContain("<script>");
    const keyboard = JSON.stringify(sent?.payload["reply_markup"]);
    expect(keyboard).toContain(`lg:n:${CHALLENGE}`);
    expect(keyboard).not.toContain("lg:y");
  });

  test("a typed code goes to the sign-in with the id from Telegram", async () => {
    await mosaic.bot.handleUpdate(message(OWNER, "123 456"));
    expect(asked).toEqual([`answer ${OWNER} 123456`]);
    expect(sentTexts()).toEqual(["✅ Вход подтверждён. Вернитесь на страницу."]);
  });

  test("a wrong code says how many tries are left", async () => {
    answered = { kind: "wrong", left: 2 };
    await mosaic.bot.handleUpdate(message(OWNER, "000000"));
    expect(sentTexts()[0]).toContain("2");
  });

  test("a forwarded number and a longer text are not codes", async () => {
    const forwarded = message(OWNER, "123456");
    await mosaic.bot.handleUpdate({
      ...forwarded,
      message: {
        ...forwarded.message,
        forward_origin: { type: "hidden_user", sender_user_name: "Alex", date: 0 },
      },
    });
    await mosaic.bot.handleUpdate(message(OWNER, "заказ 123456"));
    expect(asked).toEqual([]);
  });

  test("the button declines, and a late press says the request is gone", async () => {
    await mosaic.bot.handleUpdate(press(OWNER, `lg:n:${CHALLENGE}`));
    expect(asked).toEqual([`decline ${OWNER} ${CHALLENGE}`]);
    expect(sentTexts()).toEqual(["🚫 Вход отклонён"]);
    api.calls.length = 0;
    declined = "expired";
    await mosaic.bot.handleUpdate(press(OWNER, `lg:n:${CHALLENGE}`));
    expect(sentTexts()[0]).toContain("устарел");
  });

  test("callback data that is not a sign-in answer is ignored", async () => {
    await mosaic.bot.handleUpdate(press(OWNER, "lg:n:not-a-uuid"));
    expect(asked).toEqual([]);
  });
});

describe("invitations", () => {
  test("a stranger who opens one is offered an account with what it means", async () => {
    await mosaic.bot.handleUpdate(message(777, `/start join_${CODE}`));
    expect(asked).toEqual([`offer 777 ${CODE}`]);
    const sent = api.calls.find((item) => item.method === "sendMessage");
    expect(String(sent?.payload["text"])).toContain("Администратор видит");
    expect(JSON.stringify(sent?.payload["reply_markup"])).toContain(`jn:y:${CODE}`);
  });

  test("where nothing may be said, nothing is", async () => {
    offered = "silent";
    await mosaic.bot.handleUpdate(message(777, `/start join_${CODE}`));
    expect(api.calls).toEqual([]);
  });

  test("a group cannot open one", async () => {
    const start = message(777, `/start join_${CODE}`);
    await mosaic.bot.handleUpdate({
      ...start,
      message: { ...start.message, chat: { id: -100, type: "group", title: "Acme" } },
    });
    expect(asked).toEqual([]);
  });

  test("agreeing makes the account under the id Telegram names", async () => {
    await mosaic.bot.handleUpdate(press(777, `jn:y:${CODE}`));
    expect(asked).toEqual([`accept 777 ru ${CODE}`]);
    expect(sentTexts()[0]).toContain("Аккаунт создан");
  });

  test("refusing makes nothing", async () => {
    await mosaic.bot.handleUpdate(press(777, "jn:n"));
    expect(asked).toEqual([]);
    expect(sentTexts()[0]).toContain("не создан");
  });

  test("somebody with an account is told so", async () => {
    await mosaic.bot.handleUpdate(message(OWNER, `/start join_${CODE}`));
    expect(asked).toEqual([]);
    expect(sentTexts()[0]).toContain("уже есть аккаунт");
  });
});

const post = (secret: string | null, body: unknown) =>
  mosaic.webhook("s3cret")(
    new Request("http://hub.test/api/telegram/webhook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(secret === null ? {} : { "x-telegram-bot-api-secret-token": secret }),
      },
      body: JSON.stringify(body),
    }),
  );

describe("webhook", () => {
  test("refuses a request without the secret header", async () => {
    expect((await post(null, message(OWNER, "/start"))).status).toBe(401);
    expect((await post("wrong", message(OWNER, "/start"))).status).toBe(401);
    expect(api.calls).toEqual([]);
  });

  test("handles an update that carries the secret", async () => {
    expect((await post("s3cret", message(OWNER, "/start"))).status).toBe(200);
    expect(api.calls.some((item) => item.method === "sendMessage")).toBe(true);
  });
});
