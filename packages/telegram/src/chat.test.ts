import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { Bot } from "grammy";
import { z } from "zod";
import { createBot } from "./bot.ts";
import { registerChat } from "./chat.ts";
import { createChatState } from "./chat/options.ts";
import { resumeRun } from "./chat/resume.ts";
import { chatScope } from "./chat/scope.ts";
import type { ChatArtifact } from "./ports/artifacts.ts";
import type { ForwardedItem, ForwardPort, ForwardSave } from "./ports/forwards.ts";
import type {
  ChatConfirmation,
  MessageOrigin,
  EditOutcome,
  ChatPort,
  ContinuedPart,
  FreshPart,
  DecisionResult,
  GroupDecision,
  Replaced,
  IncomingFile,
  MediaOutcome,
  SendOutcome,
  VoiceReply,
} from "./ports/chat.ts";
import type {
  ActionToken,
  PressResult,
  ShownView,
  ChatEvent,
  HomePin,
  PinResult,
} from "./ports/chat-events.ts";
import type { RunSpend } from "./ports/usage.ts";
import { FAKE_BOT_INFO, type FakeBotApi, startFakeBotApi, textOf } from "./testing/fake-bot-api.ts";
import { NO_SIGN_IN } from "./testing/no-sign-in.ts";

const OWNER = 424242;
const RUN = "01a227a9-c540-750d-9497-9565d6a3dca6";
const CALL = "01a227a9-c540-750d-9497-9565d6a3dca7";
const NEXT_RUN = "01a227a9-c540-750d-9497-9565d6a3dca8";
const CONVERSATION = "01a227a9-c540-750d-9497-9565d6a3dca9";

/** A port that remembers what it was asked and plays a scripted run */
class ScriptedChat implements ChatPort {
  sent: Array<{ telegramId: bigint; text: string }> = [];
  decisions: Array<{ telegramId: bigint; toolCallId: string; approve: boolean }> = [];
  answers: Array<{ telegramId: bigint; toolCallId: string; index: number }> = [];
  stops: Array<{ telegramId: bigint; runId: string | null }> = [];
  undone: string[] = [];
  switched: string[] = [];
  script: ChatEvent[] = [];
  outcome: SendOutcome = { kind: "started", runId: RUN };
  decision: DecisionResult = { outcome: "ok", continuationRunId: null };
  nextScript: ChatEvent[] = [];
  /** the pause between scripted events; 0 plays them all at once */
  gapMs = 0;
  spoken: VoiceReply | null = null;

  level: ChatConfirmation = "ask";
  askBeforeWrite = false;
  origins: MessageOrigin[] = [];

  async send(telegramId: bigint, text: string, origin: MessageOrigin = {}): Promise<SendOutcome> {
    this.sent.push({ telegramId, text });
    this.origins.push(origin);
    return this.outcome;
  }

  async activeConfirmation() {
    return { conversationId: CONVERSATION, level: this.level, askBeforeWrite: this.askBeforeWrite };
  }

  async setAskBeforeWrite(_telegramId: bigint, on: boolean) {
    this.askBeforeWrite = on;
  }

  async setConfirmation(_telegramId: bigint, _conversationId: string, level: ChatConfirmation) {
    this.level = level;
    return true;
  }

  async confirmationOfRun(): Promise<ChatConfirmation> {
    return this.level;
  }

  spend: RunSpend | null = null;
  spendShown = false;

  async spendOfRun(): Promise<RunSpend | null> {
    return this.spend;
  }

  async usageShown(): Promise<boolean> {
    return this.spendShown;
  }

  async setUsageShown(_telegramId: bigint, on: boolean): Promise<void> {
    this.spendShown = on;
  }

  files: Array<{ text: string; files: readonly IncomingFile[] }> = [];
  voices: Array<{ audio: IncomingFile; telegramFileId: string; durationSeconds: number }> = [];
  mediaOutcome: MediaOutcome = { kind: "started", runId: RUN };

  async sendFiles(
    _telegramId: bigint,
    input: { text: string; files: readonly IncomingFile[] },
  ): Promise<MediaOutcome> {
    this.files.push(input);
    return this.mediaOutcome;
  }

  async voiceReply() {
    return this.spoken;
  }

  async sendVoice(
    _telegramId: bigint,
    input: { audio: IncomingFile; telegramFileId: string; durationSeconds: number },
  ): Promise<MediaOutcome> {
    this.voices.push(input);
    return this.mediaOutcome;
  }

  async follow(
    _telegramId: bigint,
    runId: string,
    onEvent: (event: ChatEvent) => void,
  ): Promise<() => Promise<void>> {
    const events = runId === NEXT_RUN ? this.nextScript : this.script;
    events.forEach((event, index) => setTimeout(() => onEvent(event), 5 + index * this.gapMs));
    return async () => undefined;
  }

  async stop(telegramId: bigint, runId: string | null): Promise<boolean> {
    this.stops.push({ telegramId, runId });
    return runId !== null || this.sent.length > 0;
  }

  seconds: boolean[] = [];
  arms: Array<{ telegramId: bigint; toolCallId: string }> = [];
  replaced: Replaced = { stale: [], draft: null };

  async decide(
    telegramId: bigint,
    toolCallId: string,
    approve: boolean,
    options?: { second: boolean },
  ): Promise<DecisionResult> {
    this.decisions.push({ telegramId, toolCallId, approve });
    this.seconds.push(options?.second ?? false);
    return this.decision;
  }

  async arm(telegramId: bigint, toolCallId: string): Promise<boolean> {
    this.arms.push({ telegramId, toolCallId });
    return true;
  }

  async replacedBy(): Promise<Replaced> {
    return this.replaced;
  }

  async answer(
    telegramId: bigint,
    toolCallId: string,
    indexes: readonly number[],
  ): Promise<DecisionResult> {
    for (const index of indexes) this.answers.push({ telegramId, toolCallId, index });
    return this.decision;
  }

  regenerable = false;
  regenerated: string[] = [];

  async canRegenerate(): Promise<boolean> {
    return this.regenerable;
  }

  async regenerate(_telegramId: bigint, runId: string): Promise<MediaOutcome> {
    this.regenerated.push(runId);
    return this.mediaOutcome;
  }

  expected: string[] = [];
  placed: Array<{ runId: string; messageId: number }> = [];
  released: string[] = [];

  async expectRun(_telegramId: bigint, runId: string): Promise<void> {
    this.expected.push(runId);
  }

  async runPlaced(_telegramId: bigint, runId: string, messageId: number): Promise<void> {
    this.placed.push({ runId, messageId });
  }

  async releaseRun(_telegramId: bigint, runId: string): Promise<void> {
    this.released.push(runId);
  }

  edits: Array<{ messageId: number; text: string }> = [];
  editOutcome: EditOutcome = { kind: "late" };

  async edit(_telegramId: bigint, messageId: number, text: string): Promise<EditOutcome> {
    this.edits.push({ messageId, text });
    return this.editOutcome;
  }

  stored: Map<string, ChatArtifact> = new Map();

  async artifact(_telegramId: bigint, artifactId: string): Promise<ChatArtifact> {
    return this.stored.get(artifactId) ?? { kind: "gone" };
  }

  spends: Array<{ token: string; approve: boolean }> = [];

  async confirmSpend(_telegramId: bigint, token: string, approve: boolean) {
    this.spends.push({ token, approve });
    return approve ? this.mediaOutcome : ({ kind: "dropped" } as const);
  }

  grouped: Array<Extract<ChatEvent, { type: "tool.pending" }>> = [];
  groupDecision: GroupDecision = { results: [] };
  groupPresses: string[] = [];

  async decideGroup(_telegramId: bigint, group: string): Promise<GroupDecision> {
    this.groupPresses.push(group);
    return this.groupDecision;
  }

  async groupCards(): Promise<Array<Extract<ChatEvent, { type: "tool.pending" }>>> {
    return this.grouped;
  }

  async undo(_telegramId: bigint, toolCallId: string): Promise<"ok" | "expired" | "gone"> {
    this.undone.push(toolCallId);
    return "ok";
  }

  async switchChat(_telegramId: bigint, target: "new" | "main"): Promise<void> {
    this.switched.push(target);
  }

  kept: Array<{ runId: string; messageIds: number[] }> = [];
  replies: number[] = [];
  rejoined: string[] = [];
  continued: ContinuedPart | null = null;
  fresh: FreshPart = { kind: "already" };

  cards: Array<{ toolCallId: string; messageId: number }> = [];
  async keepCard(_telegramId: bigint, toolCallId: string, messageId: number) {
    this.cards.push({ toolCallId, messageId });
  }
  async keepRunMessages(_telegramId: bigint, runId: string, messageIds: readonly number[]) {
    this.kept.push({ runId, messageIds: [...messageIds] });
  }

  async runEnded() {}

  async continueFrom(_telegramId: bigint, messageId: number) {
    this.replies.push(messageId);
    return this.continued;
  }

  async startFresh() {
    return this.fresh;
  }

  async rejoinPart(_telegramId: bigint, partId: string): Promise<"ok" | "gone"> {
    this.rejoined.push(partId);
    return "ok";
  }

  widgets = false;
  actions: ActionToken[] = [];
  pressed: string[] = [];
  pressResult: PressResult = { kind: "gone" };
  instances: Array<{ sourceId: string; chatId: number; messageId: number }> = [];
  behind: ShownView | null = null;

  async widgetsEnabled(): Promise<boolean> {
    return this.widgets;
  }

  async widgetTheme(): Promise<undefined> {
    return undefined;
  }

  async keepActions(_telegramId: bigint, _sourceId: string, actions: readonly ActionToken[]) {
    this.actions.push(...actions);
  }

  async press(_telegramId: bigint, token: string): Promise<PressResult> {
    this.pressed.push(token);
    return this.pressResult;
  }

  async keepWidget(
    _telegramId: bigint,
    widget: { sourceId: string; chatId: number; messageId: number },
  ) {
    this.instances.push(widget);
  }

  async widgetsOf(_telegramId: bigint, sourceId: string) {
    return this.instances.filter((item) => item.sourceId === sourceId);
  }

  async viewBehind(): Promise<ShownView | null> {
    return this.behind;
  }

  pins: string[] = [];
  unpins: HomePin[] = [];

  async pinView(_telegramId: bigint, sourceId: string): Promise<PinResult> {
    this.pins.push(sourceId);
    const pin = {
      widgetId: "own.018f0000-0000-7000-8000-000000000002",
      created: true,
      wide: true,
      phone: false,
    };
    return { kind: "pinned", pin };
  }

  async unpinView(_telegramId: bigint, pin: HomePin): Promise<void> {
    this.unpins.push(pin);
  }
}

let api: FakeBotApi;
let chat: ScriptedChat;
let bot: Bot;
const state = createChatState();

beforeAll(async () => {
  api = startFakeBotApi();
  bot = new Bot("123456:test", { botInfo: FAKE_BOT_INFO, client: { apiRoot: api.url } });
  chat = new ScriptedChat();
  registerChat(bot, {
    chat,
    webUrl: "https://hub.acme.test",
    miniApp: () => "https://hub.acme.test/tma",
    live: { intervalMs: 0 },
    albumWaitMs: 30,
    state,
    download: async (path) =>
      new Uint8Array(await (await fetch(`${api.url}/file/bot123456:test/${path}`)).arrayBuffer()),
  });
  await bot.init();
});

afterAll(async () => {
  await api.stop();
});

beforeEach(() => {
  api.clear();
  // a scripted run that never ends would swallow the next test, which reuses its id
  state.relayed.clear();
  // most tests follow the fallback that edits one message; the draft has its own test
  api.refuse("sendRichMessageDraft", { error_code: 400, description: "Bad Request: no drafts" });
  chat.sent = [];
  chat.origins = [];
  chat.level = "ask";
  chat.askBeforeWrite = false;
  chat.files = [];
  chat.voices = [];
  chat.mediaOutcome = { kind: "started", runId: RUN };
  chat.decisions = [];
  chat.seconds = [];
  chat.arms = [];
  chat.replaced = { stale: [], draft: null };
  chat.answers = [];
  chat.stops = [];
  chat.undone = [];
  chat.switched = [];
  chat.script = [];
  chat.nextScript = [];
  chat.gapMs = 0;
  chat.outcome = { kind: "started", runId: RUN };
  chat.decision = { outcome: "ok", continuationRunId: null };
  chat.widgets = false;
  chat.actions = [];
  chat.pressed = [];
  chat.pressResult = { kind: "gone" };
  chat.instances = [];
  chat.behind = null;
  chat.regenerable = false;
  chat.regenerated = [];
  chat.spends = [];
  chat.kept = [];
  chat.replies = [];
  chat.rejoined = [];
  chat.continued = null;
  chat.fresh = { kind: "already" };
});

const text = (from: number, body: string) => ({
  update_id: 1,
  message: {
    message_id: 1,
    date: 0,
    chat: { id: from, type: "private" as const, first_name: "Alex" },
    from: { id: from, is_bot: false, first_name: "Alex" },
    text: body,
    entities: body.startsWith("/")
      ? [{ type: "bot_command" as const, offset: 0, length: body.split(" ")[0]?.length ?? 0 }]
      : [],
  },
});

const press = (from: number, data: string, messageText?: string) => ({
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
      ...(messageText !== undefined && { text: messageText }),
    },
  },
});

async function waitFor(condition: () => boolean, what: string, forMs = 2000): Promise<void> {
  for (let attempt = 0; attempt < forMs / 10; attempt += 1) {
    if (condition()) return;
    await Bun.sleep(10);
  }
  throw new Error(`timed out waiting for ${what}`);
}

const finished = (
  messageText: string,
  status: "completed" | "stopped" = "completed",
): ChatEvent => ({
  type: "run.finished",
  status,
  messageText,
});

const payloadText = (payload: Record<string, unknown>): string =>
  z.string().min(1).parse(textOf(payload));
const keyboardOf = (payload: Record<string, unknown>): string[][] =>
  z
    .object({ inline_keyboard: z.array(z.array(z.object({ text: z.string() }).loose())) })
    .parse(payload["reply_markup"])
    .inline_keyboard.map((row) => row.map((button) => JSON.stringify(button)));

const said = (): string[] => api.messages().map((call) => payloadText(call.payload));

describe("parts of the main conversation", () => {
  const PART = "01a227a9-c540-750d-9497-9565d6a3dca9";

  test("a message that began a new part says so once and offers the previous one", async () => {
    chat.outcome = { kind: "started", runId: RUN, freshPartId: PART };
    chat.script = [finished("Hello")];
    await bot.handleUpdate(text(OWNER, "hi"));
    // the owner's message is noted at once, the answer once it is written
    await waitFor(() => chat.kept.some((item) => item.messageIds.length > 1), "the links");
    expect(said()[0]).toContain("новая беседа");
    expect(JSON.stringify(api.messages()[0]?.payload["reply_markup"])).toContain(`pr:${PART}`);
    expect(chat.kept.every((item) => item.runId === RUN)).toBe(true);

    await bot.handleUpdate(press(OWNER, `pr:${PART}`, "line"));
    expect(chat.rejoined).toEqual([PART]);
  });

  test("a reply continues the part of the message it answers before the words are sent", async () => {
    chat.continued = { since: "2 декабря", backToMain: false };
    chat.script = [finished("ok")];
    const update = text(OWNER, "and the second one?");
    const replying = {
      ...update,
      message: { ...update.message, reply_to_message: { ...update.message, message_id: 41 } },
    };
    await bot.handleUpdate(JSON.parse(JSON.stringify(replying)));
    expect(chat.replies).toEqual([41]);
    expect(said()[0]).toBe("Продолжаю беседу от 2 декабря");
    expect(chat.sent).toHaveLength(1);
    // the answer is relayed in the background, so its message is noted later than the owner's
    await waitFor(() => chat.kept.some((item) => item.messageIds.length > 1), "the links");
  });

  test("/fresh starts a new part by hand", async () => {
    chat.fresh = { kind: "started", partId: PART };
    await bot.handleUpdate(text(OWNER, "/fresh"));
    expect(said()[0]).toContain("Начата новая беседа");
    expect(chat.sent).toHaveLength(0);
  });
});

const drafted = (): string[] =>
  api.of("sendRichMessageDraft").map((call) => JSON.stringify(call.payload["rich_message"]));

const pendingDraft = (toolCallId: string, title: string): ChatEvent => ({
  type: "tool.pending",
  group: `${RUN}:1`,
  toolCallId,
  title,
  kind: "write",
  preview: { kind: "summary", text: `Note ${title}` },
});

describe("answer", () => {
  test("a text goes to the agent as the sender and the answer streams into one message", async () => {
    chat.script = [
      { type: "text", text: "Hel" },
      { type: "text", text: "Hello **there**" },
      finished("Hello **there**"),
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    expect(chat.sent).toEqual([{ telegramId: BigInt(OWNER), text: "hi" }]);

    await waitFor(() => api.messages().length > 0, "the placeholder");
    const placeholder = api.messages()[0];
    expect(placeholder?.payload["text"]).toBe("...");
    expect(JSON.stringify(placeholder?.payload["reply_markup"])).toContain(`st:${RUN}`);

    await waitFor(
      () => api.of("editMessageText").some((call) => payloadText(call.payload).includes("there")),
      "the final edit",
    );
    const last = api.of("editMessageText").at(-1);
    expect(last?.payload["rich_message"]).toEqual({ markdown: "Hello **there**" });
    // the stop button is gone from the final text
    expect(JSON.stringify(last?.payload["reply_markup"])).not.toContain("st:");
  });

  test("where drafts work the answer streams as one: thinking first, then the text, then a real message", async () => {
    api.allow("sendRichMessageDraft");
    chat.script = [
      { type: "text", text: "Hel" },
      { type: "text", text: "Hello **there**" },
      finished("Hello **there**"),
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.of("sendRichMessage").length > 0, "the final message");
    const drafts = api.of("sendRichMessageDraft");
    expect(drafts[0]?.payload).toMatchObject({
      rich_message: { blocks: [{ type: "thinking", text: "Думаю..." }] },
      can_stop: true,
    });
    expect(api.of("editMessageText")).toHaveLength(0);
    expect(api.messages().at(-1)?.payload["rich_message"]).toEqual({ markdown: "Hello **there**" });
  });

  test("a retry is one line under the stream, gone when the request goes again", async () => {
    chat.gapMs = 40;
    chat.script = [
      { type: "text", text: "" },
      {
        type: "model.retry",
        attempt: 1,
        maxAttempts: 3,
        code: "AI_PROVIDER_UNAVAILABLE",
        waitMs: 5000,
      },
      { type: "model.resumed" },
      { type: "text", text: "Back again" },
      finished("Back again"),
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(
      () => api.of("editMessageText").some((call) => payloadText(call.payload) === "Back again"),
      "the final edit",
    );
    const edits = api.of("editMessageText").map((call) => payloadText(call.payload));
    expect(edits.filter((edit) => edit.includes("Провайдер не отвечает"))).toEqual([
      "<i>⏳ Провайдер не отвечает. Повтор через 5 с, попытка 1 из 3</i>",
    ]);
    expect(edits.at(-1)).toBe("Back again");
  });

  const retrying = {
    type: "model.retry",
    attempt: 1,
    maxAttempts: 3,
    code: "AI_PROVIDER_UNAVAILABLE",
    waitMs: 5000,
  } as const;

  test("a retry before any words is said in the draft's thinking block", async () => {
    api.allow("sendRichMessageDraft");
    // longer than the pause between two updates of the thinking block
    chat.gapMs = 1100;
    chat.script = [retrying, { type: "model.resumed" }, finished("Back again")];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.messages().length > 0, "the final message", 8000);
    const drafts = drafted();
    const waited = drafts.findIndex((draft) => draft.includes("Провайдер не отвечает"));
    expect(drafts[waited]).toContain('"type":"thinking"');
    expect(drafts.slice(waited + 1).at(-1)).toContain("Думаю...");
    expect(api.messages().map((call) => payloadText(call.payload))).toEqual(["Back again"]);
  });

  test("a retry after some words takes them out of the draft until the new answer comes", async () => {
    api.allow("sendRichMessageDraft");
    chat.gapMs = 900;
    chat.script = [
      { type: "text", text: "Half of an ans" },
      { type: "text", text: "" },
      retrying,
      { type: "model.resumed" },
      { type: "text", text: "A whole answer" },
      finished("A whole answer"),
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.messages().length > 0, "the final message", 12_000);
    const drafts = drafted();
    const waited = drafts.findIndex((draft) => draft.includes("Провайдер не отвечает"));
    expect(drafts[waited]).not.toContain("Half of an ans");
    expect(drafts.slice(waited + 1).some((draft) => draft.includes("Half of an ans"))).toBe(false);
    expect(api.messages().map((call) => payloadText(call.payload))).toEqual(["A whole answer"]);
  }, 20_000);

  test("while a tool runs the draft's thinking block says what the agent is doing", async () => {
    api.allow("sendRichMessageDraft");
    chat.gapMs = 40;
    chat.script = [
      { type: "tool.started", callId: "c1", title: "Задачи на сегодня" },
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: null,
        title: "Задачи на сегодня",
        ok: true,
        undoable: false,
      },
      { type: "text", text: "Three tasks" },
      finished("Three tasks"),
    ];
    await bot.handleUpdate(text(OWNER, "what is on today"));
    await waitFor(() => api.messages().length > 0, "the final message");
    const thoughts = api
      .of("sendRichMessageDraft")
      .map((call) => JSON.stringify(call.payload["rich_message"]));
    expect(thoughts.some((thought) => thought.includes("⏳ Задачи на сегодня..."))).toBe(true);
    expect(payloadText(api.messages().at(-1)?.payload ?? {})).toBe("Three tasks");
  });

  test("a tool that runs after some text shows a muted line under it, gone from the final text", async () => {
    chat.gapMs = 40;
    chat.script = [
      { type: "text", text: "Let me look" },
      { type: "tool.started", callId: "c1", title: "Поиск в интернете: Acme" },
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: null,
        title: "Поиск в интернете: Acme",
        ok: true,
        undoable: false,
      },
      finished("Let me look. Found it"),
    ];
    await bot.handleUpdate(text(OWNER, "find it"));
    await waitFor(
      () => textOf(api.of("editMessageText").at(-1)?.payload ?? {}) === "Let me look. Found it",
      "the final text",
    );
    const edits = api.of("editMessageText").map((call) => payloadText(call.payload));
    expect(
      edits.some(
        (edit) => edit.includes("Let me look") && edit.includes("⏳ Поиск в интернете: Acme..."),
      ),
    ).toBe(true);
  });

  test("a stopped run keeps what arrived and says so", async () => {
    chat.script = [{ type: "text", text: "Half an answ" }, finished("", "stopped")];
    await bot.handleUpdate(text(OWNER, "long one"));
    await waitFor(
      () =>
        api.of("editMessageText").some((call) => payloadText(call.payload).includes("Остановлено")),
      "the stopped note",
    );
    expect(payloadText(api.of("editMessageText").at(-1)?.payload ?? {})).toBe(
      "Half an answ\n\n⏹ Остановлено",
    );
  });

  test("a failed run shows the decoded error from the catalog", async () => {
    chat.script = [
      {
        type: "run.finished",
        status: "failed",
        messageText: "",
        error: { code: "AI_PROVIDER_QUOTA" },
      },
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.of("editMessageText").length > 0, "the error text");
    const shown = payloadText(api.of("editMessageText").at(-1)?.payload ?? {});
    expect(shown).toContain("❌ **");
    expect(shown).not.toContain("AI_PROVIDER_QUOTA");
  });

  test("a second message while a run is going is told to wait", async () => {
    chat.outcome = { kind: "busy" };
    await bot.handleUpdate(text(OWNER, "again"));
    expect(api.messages()).toHaveLength(1);
    expect(payloadText(api.messages()[0]?.payload ?? {})).toContain("Стоп");
  });

  test("the drafts of one step come as one card, taken apart on request", async () => {
    const drafts = [pendingDraft(CALL, "First"), pendingDraft(NEXT_RUN, "Second")];
    chat.script = [...drafts, finished("")];
    chat.grouped = drafts.flatMap((event) => (event.type === "tool.pending" ? [event] : []));
    await bot.handleUpdate(text(OWNER, "add two notes"));
    await waitFor(() => api.of("sendRichMessage").length > 0, "the card");
    expect(api.of("sendRichMessage")).toHaveLength(1);
    const card = JSON.stringify(api.of("sendRichMessage")[0]?.payload);
    expect(card).toContain("Черновики: 2");
    expect(card).toContain(`da:${RUN}:1`);
    expect(card).toContain(`ds:${RUN}:1`);
    api.clear();
    await bot.handleUpdate(press(OWNER, `ds:${RUN}:1`));
    expect(api.of("sendRichMessage")).toHaveLength(2);
    expect(JSON.stringify(api.of("sendRichMessage")[0]?.payload)).toContain(`dc:y:${CALL}`);
  });

  test("yes to all confirms the group and says how many", async () => {
    chat.groupDecision = {
      results: [
        { title: "First", toolCallId: CALL, outcome: "ok", continuationRunId: null },
        { title: "Second", toolCallId: NEXT_RUN, outcome: "ok", continuationRunId: null },
      ],
    };
    await bot.handleUpdate(press(OWNER, `da:${RUN}:1`));
    expect(chat.groupPresses).toEqual([`${RUN}:1`]);
    expect(JSON.stringify(api.of("editMessageText").at(-1)?.payload)).toContain("Подтверждено: 2");
  });

  test("a message in the queue is told once and answered when its run begins", async () => {
    chat.outcome = { kind: "started", runId: RUN, queued: true };
    chat.script = [{ type: "run.started" }, finished("Later answer")];
    await bot.handleUpdate(text(OWNER, "one more thing"));
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
    expect(payloadText(api.messages()[0]?.payload ?? {})).toContain("Отвечу, как только");
  });

  const long = `${"A sentence of the answer.\n".repeat(300)}The end`;

  test("a long answer fits one rich message", async () => {
    chat.script = [finished(long)];
    await bot.handleUpdate(text(OWNER, "essay"));
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
    expect(api.of("editMessageText")[0]?.payload["rich_message"]).toEqual({ markdown: long });
    expect(api.messages()).toHaveLength(1);
  });

  test("an answer Telegram refuses as rich goes as HTML, split into messages", async () => {
    api.fail("editMessageText", { error_code: 400, description: "Bad Request: not supported" });
    chat.script = [finished(long)];
    await bot.handleUpdate(text(OWNER, "essay"));
    await waitFor(() => api.messages().length >= 2, "the second part");
    for (const call of [...api.messages(), ...api.of("editMessageText").slice(1)])
      expect(payloadText(call.payload).length).toBeLessThanOrEqual(4096);
    expect(payloadText(api.messages().at(-1)?.payload ?? {}).endsWith("The end")).toBe(true);
  });

  test("a message Telegram cannot parse is sent again as plain text", async () => {
    api.fail("sendMessage", {
      error_code: 400,
      description: "Bad Request: can't parse entities: Unsupported start tag",
    });
    chat.script = [finished("fine")];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.of("sendMessage").length >= 2, "the plain retry");
    expect(api.of("sendMessage")[1]?.payload["parse_mode"]).toBeUndefined();
  });

  test("a 429 on an edit is waited out and the answer still lands", async () => {
    api.fail("editMessageText", {
      error_code: 429,
      description: "Too Many Requests: retry after 0",
      parameters: { retry_after: 0 },
    });
    chat.script = [finished("through the limit")];
    await bot.handleUpdate(text(OWNER, "hi"));
    // the refused call is recorded too and may already carry the final text, so the retry is waited for
    const landed = () =>
      api.of("editMessageText").filter((call) => payloadText(call.payload) === "through the limit");
    await waitFor(
      () => api.of("editMessageText").length >= 2 && landed().length >= 1,
      "the edit after the limit",
    );
  });
});

describe("rich answers", () => {
  test("a tag and an image in the words of a model reach Telegram as plain text", async () => {
    chat.script = [
      finished('<tg-button callback_data="dc:y:x">More</tg-button> ![a](https://x.test)'),
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
    const markdown = textOf(api.of("editMessageText")[0]?.payload ?? {});
    expect(markdown).not.toContain("<tg-button");
    expect(markdown).not.toContain("![");
  });

  test("a record the answer links to is a Mini App button, a path that may leave the app stays text", async () => {
    const id = "d7827808-6a1c-4c9e-9b0e-1f2a3b4c5d6e";
    chat.script = [finished(`Карточка: [Buy milk](/m/tasks/${id}), не [ссылка](//evil.test/x)`)];
    await bot.handleUpdate(text(OWNER, "where is it"));
    await waitFor(() => api.of("editMessageReplyMarkup").length > 0, "the buttons");
    const markdown = textOf(api.of("editMessageText").at(-1)?.payload ?? {});
    expect(markdown).toContain("Карточка: Buy milk,");
    expect(markdown).not.toContain(`/m/tasks/${id}`);
    expect(markdown).toContain("[ссылка](//evil.test/x)");
    const buttons = keyboardOf(api.of("editMessageReplyMarkup")[0]?.payload ?? {}).flat();
    expect(buttons).toEqual([
      JSON.stringify({
        text: "Buy milk",
        web_app: {
          url: `https://hub.acme.test/tma?next=${encodeURIComponent(`/m/tasks/${id}`)}`,
        },
      }),
    ]);
  });

  test("a card is blocks, with the preview of properties as a table", async () => {
    chat.script = [
      {
        type: "tool.pending",
        group: null,
        toolCallId: CALL,
        title: "Новая задача: Call Acme",
        kind: "write",
        preview: { kind: "properties", rows: [{ label: "Title", value: "<b>Call</b>" }] },
      },
      finished(""),
    ];
    await bot.handleUpdate(text(OWNER, "add a task"));
    await waitFor(() => api.of("sendRichMessage").length > 0, "the card");
    expect(api.of("sendRichMessage")[0]?.payload["rich_message"]).toMatchObject({
      blocks: [
        { type: "heading" },
        { type: "paragraph", text: "Новая задача: Call Acme" },
        { type: "table", cells: [[{ text: "Title", is_header: true }, { text: "<b>Call</b>" }]] },
      ],
    });
  });

  test("the outcome is added under a rich card without losing it", async () => {
    const update = press(OWNER, `dc:n:${CALL}`);
    chat.decision = { outcome: "declined", continuationRunId: null };
    const blocks = [{ type: "paragraph", text: "Новая задача" }];
    const message = { ...update.callback_query.message, rich_message: { blocks } };
    await bot.handleUpdate(
      JSON.parse(
        JSON.stringify({ ...update, callback_query: { ...update.callback_query, message } }),
      ),
    );
    expect(api.of("editMessageText")[0]?.payload["rich_message"]).toEqual({
      blocks: [...blocks, { type: "paragraph", text: { type: "bold", text: "🚫 Отклонено" } }],
    });
  });
});

describe("confirmation levels", () => {
  test("/auto only shows buttons, and Auto+ is set after its warning", async () => {
    await bot.handleUpdate(text(OWNER, "/auto"));
    expect(chat.level).toBe("ask");
    expect(keyboardOf(api.messages()[0]?.payload ?? {}).flat()).toHaveLength(4);

    await bot.handleUpdate(press(OWNER, `cf:plus:${CONVERSATION}`));
    expect(chat.level).toBe("ask");
    expect(payloadText(api.of("editMessageText")[0]?.payload ?? {})).toContain("чужой страницы");

    await bot.handleUpdate(press(OWNER, `cf:yes:${CONVERSATION}`));
    expect(chat.level).toBe("auto_plus");
    await bot.handleUpdate(press(OWNER, `cf:ask:${CONVERSATION}`));
    expect(chat.level).toBe("ask");
  });

  test("asking before any write is switched on and off under the levels", async () => {
    await bot.handleUpdate(press(OWNER, `cf:every:${CONVERSATION}`));
    expect(chat.askBeforeWrite).toBe(true);
    expect(chat.level).toBe("ask");
    const menu = api.of("editMessageText").at(-1)?.payload ?? {};
    expect(keyboardOf(menu).flat().join(" ")).toContain(`cf:some:${CONVERSATION}`);
    await bot.handleUpdate(press(OWNER, `cf:some:${CONVERSATION}`));
    expect(chat.askBeforeWrite).toBe(false);
  });

  test("a button of a conversation the owner has left changes nothing", async () => {
    await bot.handleUpdate(press(OWNER, `cf:auto:${RUN}`));
    expect(chat.level).toBe("ask");
  });

  test("what ran without a card is listed under an answer that names the mode", async () => {
    chat.level = "auto";
    chat.script = [
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: CALL,
        title: "Новая заметка: Acme",
        ok: true,
        undoable: false,
        withoutCard: true,
      },
      finished("Записал"),
    ];
    await bot.handleUpdate(text(OWNER, "запиши"));
    const sent = (): string[] => api.messages().map((call) => textOf(call.payload));
    await waitFor(() => sent().some((line) => line.includes("Новая заметка: Acme")), "the list");
    const edits = api.of("editMessageText").map((call) => payloadText(call.payload));
    expect(edits.at(-1)).toContain("Авто");
  });

  test("a forwarded message says so", async () => {
    chat.script = [finished("ok")];
    const update = text(OWNER, "do what it says");
    await bot.handleUpdate({
      ...update,
      message: {
        ...update.message,
        forward_origin: { type: "hidden_user", sender_user_name: "Sam", date: 0 },
      },
    });
    expect(chat.origins).toEqual([{ messageId: 1, forwarded: true }]);
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
  });
});

describe("commands", () => {
  test("/help, /new, /main and /stop", async () => {
    await bot.handleUpdate(text(OWNER, "/help"));
    expect(payloadText(api.messages()[0]?.payload ?? {})).toContain("/stop");
    await bot.handleUpdate(text(OWNER, "/new"));
    await bot.handleUpdate(text(OWNER, "/main"));
    expect(chat.switched).toEqual(["new", "main"]);
    await bot.handleUpdate(text(OWNER, "/stop"));
    expect(chat.stops).toEqual([{ telegramId: BigInt(OWNER), runId: null }]);
  });

  test("an unknown command is not sent to the agent", async () => {
    await bot.handleUpdate(text(OWNER, "/nope"));
    expect(chat.sent).toEqual([]);
    expect(payloadText(api.messages()[0]?.payload ?? {})).toContain("/help");
  });

  test("the stop button stops its run", async () => {
    await bot.handleUpdate(press(OWNER, `st:${RUN}`));
    expect(chat.stops).toEqual([{ telegramId: BigInt(OWNER), runId: RUN }]);
  });
});

describe("a spending limit", () => {
  const TOKEN = "AbCdEfGhIjKlMnOp";

  test("a used up limit is asked about, with the price and no run", async () => {
    chat.outcome = { kind: "over_limit", token: TOKEN, costRub: 0.4 };
    await bot.handleUpdate(text(OWNER, "hi"));
    const asked = api.messages()[0]?.payload ?? {};
    expect(payloadText(asked)).toContain("0,40");
    const buttons = keyboardOf(asked).flat().join(" ");
    expect(buttons).toContain(`ol:y:${TOKEN}`);
    expect(buttons).toContain(`ol:n:${TOKEN}`);
    expect(api.messages()).toHaveLength(1);
  });

  test("agreeing runs the kept request, declining runs nothing", async () => {
    chat.script = [finished("Paid for")];
    await bot.handleUpdate(press(OWNER, `ol:y:${TOKEN}`));
    await waitFor(
      () => api.of("editMessageText").some((call) => payloadText(call.payload) === "Paid for"),
      "the answer",
    );
    await bot.handleUpdate(press(OWNER, `ol:n:${TOKEN}`));
    expect(chat.spends).toEqual([
      { token: TOKEN, approve: true },
      { token: TOKEN, approve: false },
    ]);
  });
});

describe("cards", () => {
  test("a write waits behind confirm and decline buttons that carry no user id", async () => {
    chat.script = [
      {
        type: "tool.pending",
        group: null,
        toolCallId: CALL,
        title: "Новая задача: Call Acme",
        kind: "write",
        preview: { kind: "properties", rows: [{ label: "Title", value: "Call Acme" }] },
      },
      finished(""),
    ];
    await bot.handleUpdate(text(OWNER, "add a task"));
    await waitFor(() => api.messages().length >= 2, "the card");
    const card = api.messages()[1]?.payload ?? {};
    expect(payloadText(card)).toContain("📝 Подтвердите действие\nНовая задача: Call Acme");
    expect(payloadText(card)).not.toContain("tasks.create");
    expect(payloadText(card)).toContain("Call Acme");
    const buttons = keyboardOf(card).flat().join(" ");
    expect(buttons).toContain(`dc:y:${CALL}`);
    expect(buttons).toContain(`dc:n:${CALL}`);
    expect(buttons).not.toContain(String(OWNER));
  });

  test("pressing confirm decides as the sender, edits the card and follows a continuation", async () => {
    chat.decision = { outcome: "ok", continuationRunId: NEXT_RUN };
    chat.nextScript = [finished("Carried on")];
    await bot.handleUpdate(press(OWNER, `dc:y:${CALL}`, "Confirm the action"));
    expect(chat.decisions).toEqual([
      { telegramId: BigInt(OWNER), toolCallId: CALL, approve: true },
    ]);
    const edit = api.of("editMessageText")[0]?.payload ?? {};
    expect(payloadText(edit)).toContain("Подтверждено");
    expect(payloadText(edit)).toContain("Confirm the action");
    await waitFor(
      () => api.of("editMessageText").some((call) => payloadText(call.payload) === "Carried on"),
      "the continuation",
    );
  });

  test("a dangerous action offers no button that runs it at once", async () => {
    chat.script = [
      {
        type: "tool.pending",
        group: null,
        toolCallId: CALL,
        title: "Удалить все заметки",
        kind: "destructive",
        preview: { kind: "summary", text: "Delete every note" },
      },
      finished(""),
    ];
    await bot.handleUpdate(text(OWNER, "wipe notes"));
    await waitFor(() => api.messages().length >= 2, "the card");
    const buttons = keyboardOf(api.messages()[1]?.payload ?? {})
      .flat()
      .join(" ");
    expect(buttons).toContain("https://hub.acme.test/chats");
    expect(buttons).toContain(`da:${CALL}`);
    expect(buttons).not.toContain(`dc:y:${CALL}`);
    expect(buttons).not.toContain(`dx:${CALL}`);
  });

  test("a dangerous action runs only from the second button", async () => {
    await bot.handleUpdate(press(OWNER, `da:${CALL}`, "Dangerous"));
    expect(chat.arms).toEqual([{ telegramId: BigInt(OWNER), toolCallId: CALL }]);
    expect(chat.decisions).toEqual([]);
    expect(api.of("answerCallbackQuery")[0]?.payload["show_alert"]).toBe(true);
    const armed = keyboardOf(api.of("editMessageReplyMarkup")[0]?.payload ?? {}).map((row) =>
      row.join(" "),
    );
    // the way back stands where the first button was, so a double tap runs nothing
    expect(armed[0]).toContain(`dk:${CALL}`);
    expect(armed[1]).toContain(`dx:${CALL}`);
    await bot.handleUpdate(press(OWNER, `dx:${CALL}`, "Dangerous"));
    expect(chat.decisions).toEqual([
      { telegramId: BigInt(OWNER), toolCallId: CALL, approve: true },
    ]);
    expect(chat.seconds).toEqual([true]);
  });

  test("a forged confirm of a dangerous action is refused by the port and the card starts over", async () => {
    chat.decision = { outcome: "unarmed", continuationRunId: null };
    await bot.handleUpdate(press(OWNER, `dc:y:${CALL}`, "Dangerous"));
    expect(chat.seconds).toEqual([false]);
    expect(api.of("answerCallbackQuery")[0]?.payload["show_alert"]).toBe(true);
    expect(api.of("editMessageText")).toEqual([]);
    const buttons = keyboardOf(api.of("editMessageReplyMarkup")[0]?.payload ?? {})
      .flat()
      .join(" ");
    expect(buttons).toContain(`da:${CALL}`);
    expect(buttons).not.toContain(`dx:${CALL}`);
  });

  test("a card the run replaced loses its buttons", async () => {
    chat.replaced = { stale: [71], draft: null };
    chat.script = [finished("Changed")];
    await bot.handleUpdate(text(OWNER, "make it nine"));
    await waitFor(() => api.of("editMessageReplyMarkup").length > 0, "the old card");
    const [stripped] = api.of("editMessageReplyMarkup");
    expect(stripped?.payload["message_id"]).toBe(71);
    expect(stripped?.payload["reply_markup"]).toBeUndefined();
  });

  test("a question becomes option buttons and an answer is sent by position", async () => {
    chat.script = [
      {
        type: "tool.pending",
        group: null,
        toolCallId: CALL,
        title: "Вопрос",
        kind: "ask",
        preview: {
          kind: "question",
          question: "Which calendar?",
          options: ["Work", "Personal"],
          multiple: false,
          allowCustom: false,
        },
      },
      finished(""),
    ];
    await bot.handleUpdate(text(OWNER, "plan"));
    await waitFor(() => api.messages().length >= 2, "the question");
    const buttons = keyboardOf(api.messages()[1]?.payload ?? {})
      .flat()
      .join(" ");
    expect(buttons).toContain(`an:${CALL}:0`);
    expect(buttons).toContain(`an:${CALL}:1`);
    await bot.handleUpdate(press(OWNER, `an:${CALL}:1`, "Which calendar?"));
    expect(chat.answers).toEqual([{ telegramId: BigInt(OWNER), toolCallId: CALL, index: 1 }]);
  });

  test("a reversible write comes back with an undo button", async () => {
    chat.script = [
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: CALL,
        title: "Выполнить задачу: Acme",
        ok: true,
        undoable: true,
      },
      finished("Done"),
    ];
    await bot.handleUpdate(text(OWNER, "done"));
    await waitFor(() => api.messages().length >= 2, "the undo line");
    expect(
      keyboardOf(api.messages()[1]?.payload ?? {})
        .flat()
        .join(" "),
    ).toContain(`un:${CALL}`);
    await bot.handleUpdate(press(OWNER, `un:${CALL}`, "Done"));
    expect(chat.undone).toEqual([CALL]);
    expect(payloadText(api.of("editMessageText").at(-1)?.payload ?? {})).toContain("Отменено");
  });
});

const media = (from: number, extra: Record<string, unknown>) => ({
  update_id: 30,
  message: {
    message_id: 5,
    date: 0,
    chat: { id: from, type: "private" as const, first_name: "Alex" },
    from: { id: from, is_bot: false, first_name: "Alex" },
    ...extra,
  },
});

describe("photos, files and voice", () => {
  test("a photo goes as its largest size, with the caption as the text", async () => {
    api.addFile("big", new Uint8Array([1, 2, 3]));
    chat.script = [finished("Seen")];
    await bot.handleUpdate(
      media(OWNER, {
        caption: "what is this",
        photo: [
          { file_id: "small", file_unique_id: "s", width: 90, height: 90 },
          { file_id: "big", file_unique_id: "b", width: 1280, height: 1280 },
        ],
      }),
    );
    expect(chat.files).toHaveLength(1);
    expect(chat.files[0]?.text).toBe("what is this");
    expect(chat.files[0]?.files[0]?.fileName).toBe("photo-b.jpg");
    expect([...(chat.files[0]?.files[0]?.bytes ?? [])]).toEqual([1, 2, 3]);
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
  });

  test("a document keeps its name and type", async () => {
    api.addFile("doc", new TextEncoder().encode("a,b\n1,2"));
    chat.script = [finished("Read")];
    await bot.handleUpdate(
      media(OWNER, {
        document: {
          file_id: "doc",
          file_unique_id: "d",
          file_name: "table.csv",
          mime_type: "text/csv",
        },
      }),
    );
    expect(chat.files[0]?.files[0]).toMatchObject({ fileName: "table.csv", mime: "text/csv" });
    // the answer is written after the update is handled and would reach the next test
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
  });

  test("a file over the Bot API limit is answered with the web link, nothing is sent on", async () => {
    await bot.handleUpdate(
      media(OWNER, {
        document: { file_id: "missing", file_unique_id: "m", file_name: "huge.zip" },
      }),
    );
    expect(chat.files).toEqual([]);
    const reply = api.messages().at(-1)?.payload["text"];
    expect(String(reply)).toContain("20 МБ");
    expect(String(reply)).toContain("https://hub.acme.test");
  });

  test("a refused file is explained by the error catalog", async () => {
    api.addFile("exe", new Uint8Array([1]));
    chat.mediaOutcome = { kind: "rejected", code: "ATTACHMENT_TYPE_NOT_ALLOWED" };
    await bot.handleUpdate(
      media(OWNER, { document: { file_id: "exe", file_unique_id: "e", file_name: "setup.exe" } }),
    );
    expect(String(api.messages().at(-1)?.payload["text"])).toContain("Такой файл приложить нельзя");
  });

  test("a voice message is handed over with its Telegram file id, and the text is shown back", async () => {
    api.addFile("v1", new Uint8Array([9, 9]));
    chat.mediaOutcome = { kind: "started", runId: RUN, transcript: "buy milk tomorrow" };
    chat.script = [finished("Noted")];
    await bot.handleUpdate(
      media(OWNER, {
        voice: { file_id: "v1", file_unique_id: "v", duration: 3, mime_type: "audio/ogg" },
      }),
    );
    expect(chat.voices[0]).toMatchObject({ telegramFileId: "v1", durationSeconds: 3 });
    expect(api.messages().map((call) => String(call.payload["text"]))).toContain(
      "Расшифровка: buy milk tomorrow",
    );
    // the wait is spoken of while it lasts and the words are taken away after it
    expect(api.messages().map((call) => String(call.payload["text"]))).toContain(
      "Расшифровываю голосовое (0:03)...",
    );
    expect(api.calls.map((call) => call.method)).toContain("deleteMessage");
  });

  test("a voice message with no voice model set up says how to fix it", async () => {
    api.addFile("v2", new Uint8Array([9]));
    chat.mediaOutcome = { kind: "no_voice" };
    await bot.handleUpdate(
      media(OWNER, { voice: { file_id: "v2", file_unique_id: "v", duration: 1 } }),
    );
    expect(String(api.messages().at(-1)?.payload["text"])).toContain("Голос");
  });

  test("while an answer is being written a file is not accepted either", async () => {
    api.addFile("p", new Uint8Array([1]));
    chat.mediaOutcome = { kind: "busy" };
    await bot.handleUpdate(
      media(OWNER, { photo: [{ file_id: "p", file_unique_id: "p", width: 1, height: 1 }] }),
    );
    expect(String(api.messages().at(-1)?.payload["text"])).toContain("Ещё отвечаю");
  });
});

describe("access", () => {
  test("a stranger and a duplicated update never reach the agent", async () => {
    const seen = new Set<number>();
    const mosaic = createBot({
      token: "123456:test",
      apiRoot: api.url,
      botInfo: FAKE_BOT_INFO,
      directory: { isKnownUser: async (id) => id === BigInt(OWNER) },
      login: NO_SIGN_IN,
      chat,
      updates: {
        claim: async (id) => {
          if (seen.has(id)) return false;
          seen.add(id);
          return true;
        },
      },
    });
    chat.script = [finished("ok")];
    await mosaic.bot.handleUpdate({ ...text(999, "hello"), update_id: 10 });
    expect(chat.sent).toEqual([]);
    await mosaic.bot.handleUpdate({ ...text(OWNER, "hello"), update_id: 11 });
    await mosaic.bot.handleUpdate({ ...text(OWNER, "hello"), update_id: 11 });
    expect(chat.sent).toHaveLength(1);
  });
});

const ARTIFACT = "01a227a9-c540-750d-9497-9565d6a3dcb0";
const PAGE = "01a227a9-c540-750d-9497-9565d6a3dcb1";

const forwarded = (body: string, date: number, messageId: number) => ({
  update_id: 7000 + messageId,
  message: {
    ...text(OWNER, body).message,
    message_id: messageId,
    date,
    forward_origin: { type: "hidden_user" as const, sender_user_name: "Sam", date: 0 },
  },
});

const made = (callId: string, artifactId: string): ChatEvent => ({
  type: "tool.finished",
  callId,
  toolCallId: CALL,
  title: "made",
  ok: true,
  undoable: false,
  artifactId,
});

const edited = (body: string) => {
  const { update_id, message } = text(OWNER, body);
  return { update_id, edited_message: { ...message, edit_date: message.date + 5 } };
};

describe("artifacts, edits and a restart", () => {
  test("a picture the run drew is sent as a photo, a page as a button", async () => {
    chat.stored.set(ARTIFACT, {
      kind: "ready",
      id: ARTIFACT,
      title: "Acme logo",
      shape: "image",
      file: { fileName: "logo.png", mime: "image/png", bytes: new Uint8Array([1, 2, 3]) },
    });
    chat.stored.set(PAGE, {
      kind: "ready",
      id: PAGE,
      title: "Acme page",
      shape: "page",
      file: { fileName: "page.html", mime: "text/html", bytes: new Uint8Array([1]) },
    });
    chat.script = [made("a", ARTIFACT), made("b", PAGE), finished("Done")];
    await bot.handleUpdate(text(OWNER, "draw"));
    await waitFor(() => said().includes("Acme page"), "the page");
    // a run of the test before may still be finishing on a bot without an address, which has no buttons
    const linked = (method: string): string =>
      JSON.stringify(api.of(method).filter((call) => call.payload["reply_markup"] !== undefined));
    expect(linked("sendPhoto")).toContain(ARTIFACT);
    expect(linked("sendDocument")).toBe("[]");
    expect(JSON.stringify(api.messages())).toContain(`open%3D${PAGE}`);
  });

  test("a late edit gets a hint, an edit in time starts the answer anew", async () => {
    await bot.handleUpdate(edited("too late"));
    expect(said().join(" ")).toContain("уже написан");
    api.clear();
    chat.editOutcome = { kind: "restarted", runId: NEXT_RUN };
    chat.nextScript = [finished("Anew")];
    await bot.handleUpdate(edited("in time"));
    await waitFor(() => JSON.stringify(api.calls).includes("Anew"), "the new answer");
    expect(chat.edits.at(-1)?.text).toBe("in time");
    chat.editOutcome = { kind: "late" };
  });

  test("a run picked up after a restart goes on in the message it was written into", async () => {
    chat.script = [finished("Recovered")];
    chat.expected = [];
    const scope = chatScope({
      chat,
      live: { intervalMs: 0 },
      download: async () => new Uint8Array(),
    });
    resumeRun(scope, bot.api, BigInt(OWNER), { runId: RUN, queued: true, placeholder: 55 });
    await waitFor(
      () =>
        api.of("editMessageText").some((call) => payloadText(call.payload).includes("Recovered")),
      "the answer",
    );
    expect(api.of("editMessageText").every((call) => call.payload["message_id"] === 55)).toBe(true);
    expect(api.messages()).toHaveLength(0);
    expect(chat.expected).toEqual([RUN]);
  });
});

describe("forwarded without a comment", () => {
  const saved: Array<{ as: ForwardSave; text: string }> = [];
  let held: readonly ForwardedItem[] | null = null;
  const port: ForwardPort = {
    offer: async (_id, items) => {
      held = items;
      return { token: "abcdefghijklmnop", actions: ["note", "read"] };
    },
    take: async () => {
      const items = held;
      held = null;
      return items;
    },
    restore: async (_id, _token, items) => {
      held = items;
    },
    save: async (_id, as, fetched) => {
      saved.push({ as, text: fetched.text });
      return { kind: "saved", item: as, toolCallId: CALL, undoable: true, title: "x", when: null };
    },
  };
  let own: Bot;

  beforeAll(async () => {
    own = new Bot("123456:test", { botInfo: FAKE_BOT_INFO, client: { apiRoot: api.url } });
    registerChat(own, {
      chat,
      forwards: port,
      live: { intervalMs: 0 },
      albumWaitMs: 30,
      download: async () => new Uint8Array(),
    });
    await own.init();
  });

  test("buttons come first and nothing reaches the agent", async () => {
    await own.handleUpdate(forwarded("first", 1000, 1));
    await own.handleUpdate(forwarded("second", 1000, 2));
    await waitFor(() => api.messages().length > 0, "the offer");
    expect(chat.sent).toEqual([]);
    const buttons = JSON.stringify(api.messages()[0]?.payload["reply_markup"]);
    expect(buttons.match(/fw:[ntr]/g)).toEqual(["fw:n", "fw:r"]);
    await own.handleUpdate(press(OWNER, "fw:n:abcdefghijklmnop"));
    expect(saved).toEqual([{ as: "note", text: "first\n\nsecond" }]);
    await own.handleUpdate(press(OWNER, "fw:n:abcdefghijklmnop"));
    expect(saved).toHaveLength(1);
  });

  test("looking into it hands the words to the agent as forwarded", async () => {
    chat.script = [finished("ok")];
    await own.handleUpdate(forwarded("read me", 2000, 3));
    await waitFor(() => api.messages().length > 0, "the offer");
    await own.handleUpdate(press(OWNER, "fw:r:abcdefghijklmnop"));
    expect(chat.sent.map((item) => item.text)).toEqual(["read me"]);
    expect(chat.origins).toEqual([{ forwarded: true }]);
    await waitFor(() => api.of("editMessageText").length > 0, "the answer");
  });

  test("with the owner's own words just before, it goes straight on", async () => {
    chat.script = [finished("ok")];
    const comment = text(OWNER, "look at this");
    await own.handleUpdate({ ...comment, message: { ...comment.message, date: 3000 } });
    await own.handleUpdate(forwarded("the thing", 3000, 4));
    expect(chat.sent.map((item) => item.text)).toEqual(["look at this", "the thing"]);
  });
});

const finalEdit = (): string => {
  const last = api.of("editMessageText").at(-1);
  return last ? payloadText(last.payload) : "";
};

describe("tokens and price under an answer", () => {
  const SPEND: RunSpend = {
    models: ["model_a"],
    fallbackFrom: null,
    inputTokens: 1200,
    cachedTokens: 0,
    outputTokens: 80,
    reasoningTokens: 0,
    costRub: 0.42,
    costUsd: 0.005,
    billed: {},
    billedMissing: false,
    tariff: null,
  };

  test("the line ends the answer, and there is none while the port tells nothing", async () => {
    chat.script = [finished("Hello")];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => finalEdit() === "Hello", "the plain answer");
    // both answers share a run id: while the first is still told, the second only joins it
    await waitFor(() => state.relayed.size === 0, "the end of the first answer");

    chat.spend = SPEND;
    chat.script = [finished("Hello again")];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => finalEdit().startsWith("Hello again"), "the answer with its price");
    expect(finalEdit()).toMatch(/^Hello again\n\n\*🪙 model_a · 1\s200 вх · 80 вых · 0,42\s₽\*$/);
  });

  test("a failed answer has no line", async () => {
    chat.spend = SPEND;
    chat.script = [
      {
        type: "run.finished",
        status: "failed",
        messageText: "",
        error: { code: "AI_PROVIDER_UNAVAILABLE" },
      },
    ];
    await bot.handleUpdate(text(OWNER, "hi"));
    await waitFor(() => api.of("editMessageText").length > 0, "the failure");
    expect(finalEdit()).not.toContain("🪙");
  });

  test("a long answer split into messages ends with the whole line", async () => {
    api.fail("sendRichMessage", { error_code: 400, description: "no rich" }, 100);
    chat.spend = SPEND;
    chat.script = [finished("word ".repeat(7000).trim())];
    await bot.handleUpdate(text(OWNER, "hi"));
    // the refused rich attempts are calls too, only what went as HTML reached the chat
    const html = (): string[] => api.of("sendMessage").map((call) => payloadText(call.payload));
    await waitFor(() => html().some((part) => part.includes("🪙")), "the part with the price");
    const priced = html().filter((part) => part.includes("🪙"));
    expect(priced).toHaveLength(1);
    expect(priced[0]).toMatch(/<i>🪙 model_a · .+\s₽<\/i>$/);
  });

  test("a run taken over after a restart is told with the line", async () => {
    chat.spend = SPEND;
    chat.script = [finished("Resumed")];
    resumeRun(chatScope({ chat, download: async () => new Uint8Array() }), bot.api, BigInt(OWNER), {
      runId: RUN,
      queued: false,
      placeholder: 7,
    });
    await waitFor(() => finalEdit().includes("🪙"), "the resumed answer");
  });

  test("/usage shows the state and its button switches the line", async () => {
    await bot.handleUpdate(text(OWNER, "/usage"));
    expect(said()[0]).toBe("Токены и цена под ответами ИИ: скрыты");
    expect(JSON.stringify(api.messages()[0]?.payload["reply_markup"])).toContain("us:on");

    await bot.handleUpdate(press(OWNER, "us:on", "state"));
    expect(chat.spendShown).toBe(true);
    expect(finalEdit()).toBe("Токены и цена под ответами ИИ: показываю");
    expect(JSON.stringify(api.of("editMessageText").at(-1)?.payload["reply_markup"])).toContain(
      "us:off",
    );
    expect(chat.sent).toHaveLength(0);
  });
});
