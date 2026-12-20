import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { signInitData } from "@mosaic/telegram";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import {
  type ApiHarness,
  type AskedSignIn,
  askToSignIn,
  BOT_TOKEN,
  codeInLink,
  OWNER_TELEGRAM_ID,
  pollSignIn,
  postUpdate,
  startApi,
} from "./harness.ts";

let api: ApiHarness;
const OWNER = Number(OWNER_TELEGRAM_ID);

beforeAll(async () => {
  api = await startApi();
}, 120_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

beforeEach(async () => {
  await api.resetLimits();
  api.telegram.calls.length = 0;
});

// the same derivation the module uses; the key is the all-zero test key from the harness
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

const deliver = (update: unknown, secret: string | null = SECRET): Promise<Response> =>
  postUpdate(api, secret, update);

// Telegram never reuses an update id, and the bot drops a repeated one
let nextUpdateId = 0;
const press = (from: number, data: string) => ({
  update_id: (nextUpdateId += 1),
  callback_query: {
    id: "cb",
    chat_instance: "ci",
    from: { id: from, is_bot: false, first_name: "Alex" },
    data,
    message: { message_id: 7, date: 0, chat: { id: from, type: "private", first_name: "Alex" } },
  },
});

const say = (from: number, text: string) => ({
  update_id: (nextUpdateId += 1),
  message: {
    message_id: nextUpdateId,
    date: Math.floor(Date.now() / 1000),
    chat: { id: from, type: "private", first_name: "Alex" },
    from: { id: from, is_bot: false, first_name: "Alex" },
    text,
    ...(text.startsWith("/") && {
      entities: [{ type: "bot_command", offset: 0, length: text.split(" ")[0]?.length ?? 0 }],
    }),
  },
});

const createChallenge = (): Promise<AskedSignIn> => askToSignIn(api, "Safari on Acme Mac");
const openLink = (from: number, challenge: AskedSignIn) =>
  deliver(say(from, `/start login_${codeInLink(challenge.link, "login_")}`));
const poll = (challenge: AskedSignIn): Promise<Response> => pollSignIn(api, challenge);
const sentTo = (chat: number): string[] =>
  api.telegram
    .messages()
    .filter((call) => call.payload["chat_id"] === chat)
    .map((call) => textOf(call.payload));

describe("sign-in through the bot", () => {
  test("the owner opens the link, reads where the page is and types its code", async () => {
    const challenge = await createChallenge();
    expect(api.telegram.messages()).toEqual([]);
    expect((await openLink(OWNER, challenge)).status).toBe(200);
    const sent = api.telegram.of("sendMessage").at(-1);
    expect(sent?.payload["chat_id"]).toBe(OWNER);
    expect(textOf(sent?.payload ?? {})).toContain("Safari on Acme Mac");
    // the code is on the page alone, and no button confirms
    expect(JSON.stringify(sent?.payload ?? {})).not.toContain(challenge.code);
    expect(JSON.stringify(sent?.payload["reply_markup"])).toContain(`lg:n:${challenge.id}`);
    expect(JSON.stringify(sent?.payload["reply_markup"])).not.toContain("lg:y");

    expect(await (await poll(challenge)).json()).toEqual({ status: "opened" });
    expect((await deliver(say(OWNER, challenge.code))).status).toBe(200);
    expect(sentTo(OWNER).at(-1)).toContain("Вход подтверждён");
    const confirmed = await poll(challenge);
    expect(await confirmed.json()).toEqual({ status: "confirmed" });
    expect(confirmed.headers.get("set-cookie")).toContain("mosaic_session=");
  });

  test("digits typed for a sign-in do not become a message to the assistant", async () => {
    const challenge = await createChallenge();
    await openLink(OWNER, challenge);
    const before = await api.admin.query("SELECT count(*)::int AS n FROM message");
    await deliver(say(OWNER, challenge.code === "000000" ? "000001" : "000000"));
    await deliver(say(OWNER, `${challenge.code.slice(0, 3)} ${challenge.code.slice(3)}`));
    const after = await api.admin.query("SELECT count(*)::int AS n FROM message");
    expect(after.rows[0]?.n).toBe(before.rows[0]?.n);
    expect(await (await poll(challenge)).json()).toEqual({ status: "confirmed" });
  });

  test("the button declines the request", async () => {
    const challenge = await createChallenge();
    await openLink(OWNER, challenge);
    await deliver(press(OWNER, `lg:n:${challenge.id}`));
    expect((await poll(challenge)).status).toBe(403);
    expect(api.telegram.calls.some((call) => call.method === "editMessageText")).toBe(true);
  });

  test("a stranger who opens the link gets silence and changes nothing", async () => {
    const challenge = await createChallenge();
    expect((await openLink(999_999, challenge)).status).toBe(200);
    await deliver(say(999_999, challenge.code));
    await deliver(press(999_999, `lg:n:${challenge.id}`));
    expect(sentTo(999_999)).toEqual([]);
    expect(await (await poll(challenge)).json()).toEqual({ status: "pending" });
  });
});

describe("webhook", () => {
  test("a request without the secret header is refused", async () => {
    expect((await deliver(press(OWNER, "x"), null)).status).toBe(401);
    expect((await deliver(press(OWNER, "x"), "wrong")).status).toBe(401);
  });
});

// an initData opens one session, so each launch of the Mini App is a second apart
let launches = 0;
const authDate = (): string => String(Math.floor(Date.now() / 1000) - (launches += 1));
const signIn = (initData: string): Promise<Response> =>
  fetch(`${api.base}/api/auth/telegram-app`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ initData }),
  });

const userField = (id: number): string => JSON.stringify({ id, first_name: "Alex" });

describe("Mini App sign-in", () => {
  test("signed initData of the owner opens a session", async () => {
    const initData = signInitData({ auth_date: authDate(), user: userField(OWNER) }, BOT_TOKEN);
    const response = await signIn(initData);
    expect(response.status).toBe(204);
    const cookie = (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    const session = await fetch(`${api.base}/api/auth/sessions`, { headers: { cookie } });
    const body = z
      .object({ sessions: z.array(z.object({ method: z.string(), current: z.boolean() })) })
      .parse(await session.json());
    expect(body.sessions.find((item) => item.current)?.method).toBe("miniapp");
  });

  test("a stranger, a forged signature and old data are all the same 401", async () => {
    const stranger = signInitData({ auth_date: authDate(), user: userField(999_999) }, BOT_TOKEN);
    const forged = signInitData({ auth_date: authDate(), user: userField(OWNER) }, "1:other-token");
    const old = signInitData(
      { auth_date: String(Math.floor(Date.now() / 1000) - 3 * 24 * 3600), user: userField(OWNER) },
      BOT_TOKEN,
    );
    for (const initData of [stranger, forged, old]) {
      const response = await signIn(initData);
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ code: "UNAUTHENTICATED" });
    }
  });
});

describe("the Mini App as a channel of the chats", () => {
  test("what is written from it is marked so, whatever the body claims", async () => {
    const initData = signInitData({ auth_date: authDate(), user: userField(OWNER) }, BOT_TOKEN);
    const cookie = ((await signIn(initData)).headers.get("set-cookie") ?? "").split(";")[0] ?? "";
    const call = (method: string, path: string, body?: unknown) =>
      fetch(`${api.base}/api${path}`, {
        method,
        headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
    const Id = z.object({ id: z.string() });
    const main = Id.parse(await (await call("GET", "/conversations/main")).json());
    const chat = Id.parse(await (await call("POST", "/conversations", { mode: "hub" })).json());
    for (const id of [main.id, chat.id]) {
      const sent = await call("POST", `/conversations/${id}/messages`, {
        text: "From the phone",
        channel: "web",
      });
      expect(sent.status).toBe(202);
    }
    const stored = await api.admin.query(
      "SELECT channel FROM message WHERE text = 'From the phone'",
    );
    expect(stored.rows.map((row) => row.channel)).toEqual(["miniapp", "miniapp"]);
    const audit = await api.admin.query(
      "SELECT source FROM audit_log WHERE action LIKE '%onversation%' ORDER BY created_at DESC LIMIT 1",
    );
    expect(audit.rows[0]?.source).toBe("miniapp");
  });
});
