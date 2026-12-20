import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { textOf } from "@mosaic/telegram/testing";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { type ApiHarness, OWNER_TELEGRAM_ID, postUpdate, signIn, startApi } from "./harness.ts";

setDefaultTimeout(60_000);

const OWNER = Number(OWNER_TELEGRAM_ID);
// the same derivation the module uses; the key is the all-zero test key from the harness
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

let api: ApiHarness;
let cookie = "";
let nextUpdateId = 100;

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
  const made = await fetch(`${api.base}/api/calendar/events`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      title: "Review Acme",
      start: "2030-01-02T13:00",
      end: "2030-01-02T14:00",
    }),
  });
  expect(made.status).toBe(201);
}, 120_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

beforeEach(async () => {
  await api.resetLimits();
  api.telegram.calls.length = 0;
});

const say = (from: number, text: string): Promise<Response> =>
  postUpdate(api, SECRET, {
    update_id: (nextUpdateId += 1),
    message: {
      message_id: nextUpdateId,
      date: 0,
      chat: { id: from, type: "private", first_name: "Alex" },
      from: { id: from, is_bot: false, first_name: "Alex" },
      text,
      entities: [{ type: "bot_command", offset: 0, length: "/cal".length }],
    },
  });

const sentText = (): string => textOf(api.telegram.messages()[0]?.payload ?? {});

describe("/cal over the real calendar", () => {
  test("a phrase names the period and the owner's events are listed", async () => {
    expect((await say(OWNER, "/cal 02.01.2030")).status).toBe(200);
    expect(sentText()).toContain("13:00-14:00 Review Acme");
  });

  test("another day is empty", async () => {
    await say(OWNER, "/cal 05.01.2030");
    expect(sentText()).not.toContain("Review Acme");
    expect(sentText()).toContain("Ничего не запланировано");
  });

  test("a stranger gets nothing", async () => {
    await say(999_999, "/cal 02.01.2030");
    expect(api.telegram.calls).toEqual([]);
  });
});
