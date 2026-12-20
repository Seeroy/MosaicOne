import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { TelegramWidgetsService } from "../src/telegram/widgets.service.ts";
import { textOf } from "@mosaic/telegram/testing";
import {
  apiCall,
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
} from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let cookie = "";
let conversationId = "";

const History = z.object({
  messages: z.array(z.object({ role: z.string() })),
  toolCalls: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      view: z.record(z.string(), z.unknown()).nullable(),
    }),
  ),
});
const Pressed = z.object({
  outcome: z.enum(["done", "pending", "failed"]),
  toolCall: z.object({ id: z.string(), name: z.string(), status: z.string(), kind: z.string() }),
});

const call = apiCall(
  () => `${api.base}/api`,
  () => cookie,
);

const history = async () =>
  History.parse(await (await call("GET", `/conversations/${conversationId}/messages`)).json());
const viewOf = async (id: string): Promise<string> =>
  JSON.stringify((await history()).toolCalls.find((item) => item.id === id)?.view);
const press = (id: string, action: unknown) =>
  call("POST", `/tool-calls/${id}/view-action`, { action });
const items = async (): Promise<string[]> =>
  z
    .array(z.string())
    .parse(
      (await api.admin.query("SELECT value FROM module_kv WHERE module_slug = 'board'")).rows[0]
        ?.value ?? [],
    );

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  await api.installPing();
  expect(
    await api.installModule(new URL("./fixtures/board-module/", import.meta.url).pathname),
  ).toBe("active");
  cookie = await signIn(api);
  const provider = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  );
  fake.route("/models", { data: [{ id: "model-a" }] });
  await call("PUT", "/ai/roles/chat", { providerId: provider.id, model: "model-a" });
  conversationId = z
    .object({ id: z.string() })
    .parse(await (await call("GET", "/conversations/main")).json()).id;
}, 240_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

describe("screens and slots filled by views", () => {
  const Registry = z.object({
    modules: z.array(
      z.object({
        slug: z.string(),
        bundleUrl: z.string().optional(),
        screens: z.array(z.record(z.string(), z.unknown())),
        slots: z.array(z.record(z.string(), z.unknown())),
      }),
    ),
  });

  test("the registry names the view, and a module of views only has no bundle", async () => {
    const { modules } = Registry.parse(await (await call("GET", "/modules/registry")).json());
    const board = modules.find((module) => module.slug === "board");
    expect(board?.bundleUrl).toBeUndefined();
    expect(board?.screens).toEqual([{ path: "/", view: "board.list" }]);
    expect(board?.slots).toEqual([{ slot: "today.sidebar", view: "board.summary", order: 50 }]);
  });

  test("the core draws the view for the screen, with a slot prop as a param", async () => {
    const drawn = await call("POST", "/module-ui/board/views", {
      view: "board.summary",
      params: { date: "2030-01-01" },
    });
    expect(drawn.status).toBe(200);
  });
});

describe("views in the chat", () => {
  let sourceId = "";

  test("the agent shows a view and the history keeps it", async () => {
    fake.script(
      {
        toolCalls: [
          { name: "board__add", args: { title: "milk" } },
          { name: "board__add", args: { title: "bread" } },
        ],
      },
      { toolCalls: [{ name: "show_view", args: { view: "board.list" } }] },
      { text: "Here is the board" },
    );
    await call("POST", `/conversations/${conversationId}/messages`, { text: "show the board" });
    for (let attempt = 0; attempt < 200 && sourceId === ""; attempt += 1) {
      const now = await history();
      if (now.messages.some((message) => message.role === "assistant"))
        sourceId = now.toolCalls.find((item) => item.name === "show_view")?.id ?? "";
      await Bun.sleep(100);
    }
    expect(await viewOf(sourceId)).toContain("milk");
    // the model got the text of the view, not the tree
    const sent = JSON.stringify(fake.requests.at(-1)?.body);
    expect(sent).toContain("board.list");
    expect(sent).not.toContain('\\"type\\":\\"card\\"');
  });

  test("a reversible write runs at once, redraws the view and can be undone", async () => {
    const response = await press(sourceId, { tool: "board.done", input: { title: "milk" } });
    expect(response.status).toBe(200);
    const result = Pressed.parse(await response.json());
    expect(result.outcome).toBe("done");
    expect(await items()).toEqual(["bread"]);
    expect(await viewOf(sourceId)).not.toContain("milk");
    expect((await call("POST", `/tool-calls/${result.toolCall.id}/undo`)).status).toBe(200);
    expect((await items()).toSorted()).toEqual(["bread", "milk"]);
    expect(await viewOf(sourceId)).toContain("milk");
  });

  test("a plain write and a deletion wait behind a card", async () => {
    const result = Pressed.parse(
      await (await press(sourceId, { tool: "board.archive", input: { title: "milk" } })).json(),
    );
    expect(result.outcome).toBe("pending");
    expect(await items()).toContain("milk");
    const pending = await (await call("GET", `/conversations/${conversationId}/pending`)).text();
    expect(pending).toContain(result.toolCall.id);
    await call("POST", `/tool-calls/${result.toolCall.id}/decision`, { approve: true });
    expect(await items()).toEqual(["bread"]);
    expect(await viewOf(sourceId)).not.toContain("milk");

    const clear = Pressed.parse(
      await (await press(sourceId, { tool: "board.clear", input: {} })).json(),
    );
    expect(clear).toMatchObject({ outcome: "pending", toolCall: { kind: "destructive" } });
    expect(await items()).toEqual(["bread"]);
  });

  test("open draws another view", async () => {
    const result = Pressed.parse(
      await (await press(sourceId, { open: "board.summary", params: {} })).json(),
    );
    expect(result.outcome).toBe("done");
    expect(await viewOf(result.toolCall.id)).toContain("stat");
  });

  test("an action the view does not hold, or of another module, is refused", async () => {
    for (const action of [
      { tool: "board.done", input: { title: "not on the board" } },
      { tool: "ping.stamp", input: { text: "x" } },
    ]) {
      const response = await press(sourceId, action);
      expect(response.status).toBe(409);
      expect(await response.text()).toContain("VIEW_ACTION_STALE");
    }
    const unknown = await press("018f0000-0000-7000-8000-000000000009", { open: "board.list" });
    expect(unknown.status).toBe(404);
  });

  test("a press is audited as the owner's", async () => {
    const rows = await api.admin.query(
      "SELECT source, actor FROM audit_log WHERE action = 'tool.board.done'",
    );
    expect(rows.rows[0]).toMatchObject({ source: "web", actor: "owner" });
  });
});

const drawn = async (id: string) => (await call("GET", `/home/widgets/${id}/view`)).text();

describe("a view of a chat kept on the main screen", () => {
  const Board = z.object({
    wide: z.array(z.object({ id: z.string() })),
    phone: z.array(z.object({ id: z.string() })),
    standard: z.object({ wide: z.boolean(), phone: z.boolean() }),
    own: z.array(z.object({ id: z.string(), view: z.string(), module: z.string().nullable() })),
  });
  const Pinned = z.object({
    widgetId: z.string(),
    alreadyThere: z.boolean(),
    previous: z.record(z.string(), z.unknown()),
    board: Board,
  });
  const board = async () => Board.parse(await (await call("GET", "/home/layout")).json());

  test("the button under a view pins it on both screens, and the widget redraws after a write", async () => {
    const history1 = await history();
    const source = history1.toolCalls.find((item) => item.name === "show_view")?.id;
    const response = await call("POST", "/home/widgets", { toolCallId: source });
    expect(response.status).toBe(200);
    const pinned = Pinned.parse(await response.json());
    expect(pinned.board.own).toEqual([
      { id: pinned.widgetId, view: "board.list", module: "board" },
    ]);
    for (const layout of [pinned.board.wide, pinned.board.phone])
      expect(layout.at(-1)?.id).toBe(pinned.widgetId);

    expect(await drawn(pinned.widgetId)).not.toContain("jam");
    fake.script({ toolCalls: [{ name: "board__add", args: { title: "jam" } }] }, { text: "Ok" });
    const asked = fake.requests.length;
    await call("POST", `/conversations/${conversationId}/messages`, { text: "add jam" });
    for (let attempt = 0; attempt < 200 && !(await items()).includes("jam"); attempt += 1)
      await Bun.sleep(100);
    for (let attempt = 0; attempt < 200 && fake.requests.length < asked + 2; attempt += 1)
      await Bun.sleep(100);
    const calls = fake.requests.length;
    expect(await drawn(pinned.widgetId)).toContain("jam");
    expect(fake.requests.length).toBe(calls);

    const again = Pinned.parse(
      await (await call("POST", "/home/widgets", { toolCallId: source })).json(),
    );
    expect(again).toMatchObject({ widgetId: pinned.widgetId, alreadyThere: true });

    const own = `/home/widgets/${pinned.widgetId}`;
    const renamed = z
      .object({ previous: z.record(z.string(), z.unknown()), board: Board })
      .parse(await (await call("PUT", own, { title: "Acme list", params: {} })).json());
    expect(JSON.stringify(renamed.board)).toContain("own.");
    expect((await (await call("GET", "/home/layout")).text()).includes("Acme list")).toBe(true);
    expect((await call("PUT", own, { everyMinutes: 30 })).status).toBe(400);
    expect((await call("PUT", "/home/layout", renamed.previous)).status).toBe(200);
    expect((await (await call("GET", "/home/layout")).text()).includes("Acme list")).toBe(false);
    expect((await call("PUT", "/home/layout", pinned.previous)).status).toBe(200);
    expect(await board()).toMatchObject({ own: [], standard: { wide: true, phone: true } });
    expect((await call("GET", `/home/widgets/${pinned.widgetId}/view`)).status).toBe(404);
  });

  test("only a view the owner was shown can be pinned by a call", async () => {
    const other = (await history()).toolCalls.find((item) => item.name === "board.add")?.id;
    expect((await call("POST", "/home/widgets", { toolCallId: other })).status).toBe(409);
    const unknown = { toolCallId: "018f0000-0000-7000-8000-000000000009" };
    expect((await call("POST", "/home/widgets", unknown)).status).toBe(404);
  });

  test("the agent pins a view of the calendar at once, and Undo takes it away", async () => {
    fake.script(
      {
        toolCalls: [{ name: "home_add_widget", args: { view: "calendar.week", title: "Week" } }],
      },
      { text: "Pinned" },
    );
    await call("POST", `/conversations/${conversationId}/messages`, {
      text: "pin the week as a widget",
    });
    let made = "";
    for (let attempt = 0; attempt < 200 && made === ""; attempt += 1) {
      made = (await history()).toolCalls.find((item) => item.name === "home_add_widget")?.id ?? "";
      await Bun.sleep(100);
    }
    for (let attempt = 0; attempt < 200 && (await board()).own.length === 0; attempt += 1)
      await Bun.sleep(100);
    const [widget] = (await board()).own;
    expect(widget).toMatchObject({ view: "calendar.week", module: null });
    expect(await drawn(widget?.id ?? "")).toContain("card");
    expect((await call("POST", `/tool-calls/${made}/undo`)).status).toBe(200);
    expect(await board()).toMatchObject({ own: [], standard: { wide: true, phone: true } });
  });
});

const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
let updateId = 5000;

const deliver = (update: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, SECRET, { update_id: (updateId += 1), ...update });
const person = (id: number) => ({ id, is_bot: false, first_name: "Alex" });
const privateChat = (id: number) => ({ id, type: "private", first_name: "Alex" });
const say = (text: string) =>
  deliver({
    message: { message_id: updateId, date: 0, chat: privateChat(OWNER), from: person(OWNER), text },
  });
const tap = (data: string, from: number = OWNER) =>
  deliver({
    callback_query: {
      id: `cb${updateId}`,
      chat_instance: "ci",
      from: person(from),
      data,
      message: { message_id: 7, date: 0, chat: privateChat(from), text: "board" },
    },
  });
const widgetTap = (data: string, messageId: number) =>
  deliver({
    widget_query: {
      id: `wq${updateId}`,
      from: person(OWNER),
      chat: privateChat(OWNER),
      message_id: messageId,
      chat_instance: "ci",
      type: "default",
      data,
    },
  });

async function until(condition: () => boolean, what: string): Promise<void> {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (condition()) return;
    await Bun.sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

/** waits until the run is over and the bot has stopped sending */
async function told(): Promise<void> {
  let seen = -1;
  let quiet = 0;
  for (let attempt = 0; attempt < 400 && quiet < 6; attempt += 1) {
    const busy = await api.admin.query(
      "SELECT count(*)::int AS n FROM agent_run WHERE status IN ('queued', 'running') OR telegram_waits",
    );
    quiet = busy.rows[0]?.n === 0 && api.telegram.calls.length === seen ? quiet + 1 : 0;
    seen = api.telegram.calls.length;
    await Bun.sleep(50);
  }
  expect(quiet).toBeGreaterThanOrEqual(6);
}

const Keyboard = z.object({
  inline_keyboard: z.array(
    z.array(z.object({ text: z.string(), callback_data: z.string().optional() })),
  ),
});
const tokenOf = (payload: Record<string, unknown> | undefined, label: string): string =>
  Keyboard.parse(payload?.["reply_markup"])
    .inline_keyboard.flat()
    .find((button) => button.text.startsWith(label))?.callback_data ?? "";
const boardMessage = () =>
  api.telegram.messages().find((item) => textOf(item.payload).includes("Board"))?.payload;

async function showBoard(added: string): Promise<void> {
  api.telegram.clear();
  fake.script(
    { toolCalls: [{ name: "board__add", args: { title: added } }] },
    { toolCalls: [{ name: "show_view", args: { view: "board.list" } }] },
    { text: "Ok" },
  );
  await say("show the board");
}

describe("views in Telegram", () => {
  test("with widgets off the view is text and buttons, and a press runs under the policy", async () => {
    await showBoard("eggs");
    await until(() => boardMessage() !== undefined, "the board");
    expect(api.telegram.of("sendWidget")).toHaveLength(0);
    const done = tokenOf(boardMessage(), "Done");
    expect(done).toStartWith("wa:");

    // someone else's press and a made-up token do nothing
    const before = await items();
    await tap(done, 999_999);
    await tap("wa:AAAAAAAAAAAAAAAA");
    await until(() => api.telegram.of("answerCallbackQuery").length > 0, "the stale answer");
    expect(await items()).toEqual(before);

    api.telegram.clear();
    await tap(done);
    await until(() => api.telegram.of("answerCallbackQuery").length > 0, "the answer");
    expect(await items()).toHaveLength(before.length - 1);
    expect(api.telegram.of("editMessageText")).toHaveLength(1);
    expect(JSON.stringify(api.telegram.messages())).toContain("un:");
  });

  test("the button under a view keeps it on the main screen and takes that back", async () => {
    const own = async () =>
      z
        .object({ own: z.array(z.object({ view: z.string() })) })
        .parse(await (await call("GET", "/home/layout")).json()).own;
    await showBoard("salt");
    await until(() => boardMessage() !== undefined, "the board");
    // what the run still sends after the board must not be counted with the press
    await told();
    const pin = Keyboard.parse(boardMessage()?.["reply_markup"])
      .inline_keyboard.flat()
      .find((button) => button.callback_data?.startsWith("hp:"))?.callback_data;
    expect(pin).toBeDefined();

    await tap(pin ?? "", 999_999);
    api.telegram.clear();
    await tap(pin ?? "");
    await until(() => api.telegram.of("answerCallbackQuery").length > 0, "the pin");
    expect(await own()).toEqual([{ view: "board.list" }]);
    expect(api.telegram.of("editMessageReplyMarkup")).toHaveLength(1);

    const widget = z
      .object({ own: z.array(z.object({ id: z.string() })) })
      .parse(await (await call("GET", "/home/layout")).json()).own[0]?.id;
    api.telegram.clear();
    await tap(`hu:${(widget ?? "").slice(4)}:111`);
    await until(() => api.telegram.of("answerCallbackQuery").length > 0, "the unpin");
    expect(await own()).toEqual([]);
  });

  test("with widgets on it is a widget, redrawn by a press inside it", async () => {
    expect((await call("PUT", "/telegram/settings", { widgets: true })).status).toBe(200);
    await showBoard("tea");
    await until(() => api.telegram.of("sendWidget").length > 0, "the widget");
    const widget = api.telegram.of("sendWidget")[0]?.payload;
    expect(widget?.["allow_queries"]).toBe(true);
    const state = z
      .object({
        r: z.array(z.tuple([z.string(), z.string(), z.string(), z.array(z.array(z.unknown()))])),
      })
      .parse(JSON.parse(String(widget?.["chat_data"])));
    const token = String(state.r[0]?.[3][0]?.[1]);
    const stored = await api.admin.query("SELECT message_id FROM widget_instance");
    const before = await items();

    api.telegram.clear();
    await widgetTap(token, Number(stored.rows[0]?.message_id));
    await until(() => api.telegram.of("answerWidgetQuery").length > 0, "the widget answer");
    expect(await items()).toHaveLength(before.length - 1);
    expect(api.telegram.of("editMessageWidgetData")).toHaveLength(1);
  });

  test("a write made on the web redraws the widget, and nothing is pushed while nothing changes", async () => {
    const widgets = api.app.get(TelegramWidgetsService);
    await showBoard("coffee");
    await until(() => api.telegram.of("sendWidget").length > 0, "the widget");
    await widgets.refresh();
    api.telegram.clear();

    fake.script(
      { toolCalls: [{ name: "board__done", args: { title: "coffee" } }] },
      { text: "Done" },
    );
    await call("POST", `/conversations/${conversationId}/messages`, { text: "coffee is done" });
    const redrawn = () =>
      api.telegram
        .of("editMessageWidgetData")
        .some((item) => !String(item.payload["chat_data"]).includes("coffee"));
    for (let attempt = 0; attempt < 200 && !redrawn(); attempt += 1) {
      await widgets.refresh();
      await Bun.sleep(100);
    }
    expect(redrawn()).toBe(true);

    await Bun.sleep(500);
    await widgets.refresh();
    api.telegram.clear();
    expect((await call("POST", "/notifications/read-all")).ok).toBe(true);
    await widgets.refresh();
    expect(api.telegram.of("editMessageWidgetData")).toHaveLength(0);
  });
});
