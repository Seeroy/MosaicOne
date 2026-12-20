import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createBot, type MosaicBot } from "./bot.ts";
import type { CaptureOutcome } from "./ports/capture.ts";
import { FAKE_BOT_INFO, type FakeBotApi, startFakeBotApi } from "./testing/fake-bot-api.ts";

// A command inside a forwarded message was written by somebody else and must not run as the owner's own

const OWNER = 424242;
let api: FakeBotApi;
let mosaic: MosaicBot;
let ran: string[] = [];

const saved: CaptureOutcome = { kind: "rejected", code: "NOT_FOUND" };

beforeAll(() => {
  api = startFakeBotApi();
  mosaic = createBot({
    token: "123456:test",
    apiRoot: api.url,
    botInfo: FAKE_BOT_INFO,
    directory: { isKnownUser: async (id) => id === BigInt(OWNER) },
    login: {
      open: async () => ({ kind: "expired" }),
      answer: async () => null,
      decline: async () => "expired",
    },
    capture: {
      save: async (_id, item, text) => {
        ran.push(`save ${item} ${text}`);
        return saved;
      },
      choose: async () => saved,
      schedule: async () => saved,
      dated: async () => null,
      cancel: async () => {},
      keep: async () => "token",
    },
    moduleCommands: {
      menu: () => [],
      helpFor: async () => [],
      run: async (_id, command) => {
        ran.push(`module ${command}`);
        return { outcome: "reply", text: "ok" };
      },
    },
  });
});
afterAll(async () => {
  await api.stop();
});
beforeEach(() => {
  ran = [];
  api.calls.length = 0;
});

const typed = (text: string, forwarded: boolean) => ({
  update_id: 1,
  message: {
    message_id: 1,
    date: 0,
    chat: { id: OWNER, type: "private" as const, first_name: "Alex" },
    from: { id: OWNER, is_bot: false, first_name: "Alex" },
    text,
    entities: [
      { type: "bot_command" as const, offset: 0, length: text.split(" ")[0]?.length ?? 0 },
    ],
    ...(forwarded && {
      forward_origin: { type: "hidden_user" as const, sender_user_name: "Sam", date: 0 },
    }),
  },
});

describe("commands in forwarded messages", () => {
  test("a forwarded /task, /remind, /note and module command do nothing", async () => {
    for (const text of ["/task buy milk", "/remind call at 5", "/note secret", "/acme go"])
      await mosaic.bot.handleUpdate(typed(text, true));
    expect(ran).toEqual([]);
    expect(api.calls).toEqual([]);
  });

  test("the same commands typed by the owner run", async () => {
    for (const text of ["/task buy milk", "/remind call at 5", "/acme go"])
      await mosaic.bot.handleUpdate(typed(text, false));
    expect(ran).toEqual(["save task buy milk", "save reminder call at 5", "module acme"]);
  });
});
