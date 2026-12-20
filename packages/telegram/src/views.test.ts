import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { UiNode } from "@mosaic/renderer";
import { Api } from "grammy";
import type { ChatPort } from "./ports/chat.ts";
import type { ActionToken, ShownView } from "./ports/chat-events.ts";
import { type FakeBotApi, startFakeBotApi, textOf } from "./testing/fake-bot-api.ts";
import { botTexts } from "./texts.ts";
import { startDraft } from "./transport.ts";
import { presentView, redrawWidgets, type ViewDeps } from "./views.ts";

const CHAT = 424242;
const node: UiNode = {
  type: "card",
  title: "Board",
  children: [
    {
      type: "list",
      items: [
        {
          type: "row",
          title: "milk",
          actions: [
            { type: "button", label: "Done", action: { tool: "board.done", input: { n: 1 } } },
          ],
        },
      ],
    },
  ],
  footer: { type: "link", label: "Open", to: "/m/board" },
};
const view: ShownView = { sourceId: "source-1", widget: "list", node };

let fake: FakeBotApi;
let api: Api;
let widgets = false;
let kept: ActionToken[] = [];
let instances: Array<{ chatId: number; messageId: number }> = [];

const port: Pick<
  ChatPort,
  "widgetsEnabled" | "widgetTheme" | "keepActions" | "keepWidget" | "widgetsOf"
> = {
  widgetsEnabled: async () => widgets,
  widgetTheme: async () => undefined,
  keepActions: async (_id, _source, actions) => {
    kept.push(...actions);
  },
  keepWidget: async (_id, widget) => {
    instances.push(widget);
  },
  widgetsOf: async () => instances,
};

const deps = (): ViewDeps => ({
  api,
  chat: port,
  texts: botTexts("en"),
  links: { webUrl: "https://hub.acme.test", miniApp: () => "https://hub.acme.test/tma" },
  log: () => undefined,
});

beforeAll(() => {
  fake = startFakeBotApi();
  api = new Api("123456:test", { apiRoot: fake.url });
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.clear();
  widgets = false;
  kept = [];
  instances = [];
});

describe("a view in the chat", () => {
  test("with widgets off it is text and buttons that carry only tokens", async () => {
    await presentView(deps(), CHAT, 1n, view);
    expect(fake.of("sendWidget")).toHaveLength(0);
    const sent = fake.messages()[0]?.payload;
    const keyboard = JSON.stringify(sent?.["reply_markup"]);
    expect(keyboard).toContain(`wa:${kept[0]?.token}`);
    expect(keyboard).not.toContain("board.done");
    expect(keyboard).toContain("https://hub.acme.test/tma?next=%2Fm%2Fboard");
    expect(kept[0]?.action).toEqual({ tool: "board.done", input: { n: 1 } });
  });

  test("with widgets on it is a widget that is remembered and redrawn", async () => {
    widgets = true;
    await presentView(deps(), CHAT, 1n, view);
    const sent = fake.of("sendWidget")[0]?.payload;
    expect(sent?.["allow_queries"]).toBe(true);
    expect(String(sent?.["chat_data"])).toContain(kept[0]?.token ?? "no token");
    expect(fake.messages()).toHaveLength(0);
    expect(instances).toHaveLength(1);

    await redrawWidgets(deps(), 1n, view);
    expect(fake.of("editMessageWidgetData")[0]?.payload["message_id"]).toBe(
      instances[0]?.messageId,
    );
  });

  test("a switch turned off stops redrawing as well", async () => {
    instances = [{ chatId: CHAT, messageId: 5 }];
    await redrawWidgets(deps(), 1n, view);
    expect(fake.calls).toHaveLength(0);
  });

  test("a refused widget falls back to text and buttons", async () => {
    widgets = true;
    fake.fail("sendWidget", { error_code: 400, description: "Bad Request: unsupported" });
    await presentView(deps(), CHAT, 1n, view);
    expect(fake.messages()).toHaveLength(1);
    expect(instances).toHaveLength(0);
  });
});

describe("a draft", () => {
  test("streams into one draft, beats while quiet and ends with a real message", async () => {
    const draft = await startDraft(api, CHAT, "...", { heartbeatMs: 20, log: () => undefined });
    if (!draft) throw new Error("no draft");
    const id = await draft.transport.send("...", { stopButton: true });
    await draft.transport.edit(id, "Hel", { stopButton: true });
    await Bun.sleep(60);
    await draft.transport.edit(id, "Hello", { stopButton: false });
    const drafts = fake.of("sendRichMessageDraft");
    expect(drafts.length).toBeGreaterThan(2);
    expect(drafts[0]?.payload).toMatchObject({ draft_id: draft.draftId, can_stop: true });
    expect(fake.messages().map((call) => textOf(call.payload))).toEqual(["Hello"]);
    const after = fake.of("sendRichMessageDraft").length;
    await Bun.sleep(50);
    expect(fake.of("sendRichMessageDraft")).toHaveLength(after);
  });

  test("a refused draft leaves the caller to edit a message", async () => {
    fake.fail("sendRichMessageDraft", { error_code: 400, description: "Bad Request: no drafts" });
    expect(await startDraft(api, CHAT, "...", { log: () => undefined })).toBeNull();
  });
});
