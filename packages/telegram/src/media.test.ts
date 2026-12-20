import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createBot, type MosaicBot } from "./bot.ts";
import type { ChatPort, IncomingFile } from "./ports/chat.ts";
import { FAKE_BOT_INFO, type FakeBotApi, startFakeBotApi } from "./testing/fake-bot-api.ts";
import { NO_SIGN_IN } from "./testing/no-sign-in.ts";

const OWNER = 424242;
const CALL = "01a227a9-c540-750d-9497-9565d6a3dca7";

let fake: FakeBotApi;
let mosaic: MosaicBot;
let files: Array<{ text: string; files: readonly IncomingFile[] }> = [];
let voices: Array<Parameters<ChatPort["sendVoice"]>[1]> = [];
let answers: Array<readonly number[]> = [];
let locale: "ru" | "en" = "ru";

const unused = async (): Promise<never> => {
  throw new Error("these updates must not reach this call");
};

const chat: ChatPort = {
  send: unused,
  sendFiles: async (_id, input) => {
    files.push(input);
    return { kind: "busy" };
  },
  sendVoice: async (_id, input) => {
    voices.push(input);
    return { kind: "busy" };
  },
  answer: async (_id, _call, indexes) => {
    answers.push(indexes);
    return { outcome: "ok", continuationRunId: null };
  },
  viewBehind: async () => null,
  pinView: async () => ({ kind: "gone" }),
  unpinView: async () => undefined,
  voiceReply: async () => null,
  canRegenerate: unused,
  regenerate: unused,
  confirmSpend: unused,
  follow: unused,
  stop: unused,
  decide: unused,
  decideGroup: unused,
  groupCards: unused,
  undo: unused,
  switchChat: unused,
  activeConfirmation: unused,
  setAskBeforeWrite: unused,
  setConfirmation: unused,
  confirmationOfRun: async () => "ask",
  spendOfRun: async () => null,
  usageShown: unused,
  setUsageShown: unused,
  keepCard: async () => undefined,
  keepRunMessages: async () => undefined,
  runEnded: async () => undefined,
  expectRun: unused,
  runPlaced: unused,
  releaseRun: unused,
  edit: unused,
  artifact: unused,
  arm: unused,
  replacedBy: async () => ({ stale: [], draft: null }),
  continueFrom: async () => null,
  startFresh: unused,
  rejoinPart: unused,
  widgetsEnabled: unused,
  widgetTheme: unused,
  keepActions: unused,
  press: unused,
  keepWidget: unused,
  widgetsOf: unused,
};

beforeAll(async () => {
  fake = startFakeBotApi();
  mosaic = createBot({
    token: "123456:test",
    botInfo: FAKE_BOT_INFO,
    apiRoot: fake.url,
    directory: { isKnownUser: async () => true, localeOf: async () => locale },
    login: NO_SIGN_IN,
    chat,
  });
});

afterAll(async () => {
  await fake.stop();
});

beforeEach(() => {
  fake.clear();
  files = [];
  voices = [];
  answers = [];
  locale = "ru";
});

let updateId = 10;
const from = { id: OWNER, is_bot: false, first_name: "Alex" };
const privateChat = { id: OWNER, type: "private" as const, first_name: "Alex" };
const message = (extra: Record<string, unknown>) => ({
  update_id: (updateId += 1),
  message: { message_id: updateId, date: 0, chat: privateChat, from, ...extra },
});
const photo = (id: string, caption?: string) => {
  fake.addFile(id, new TextEncoder().encode(id));
  return message({
    media_group_id: "album",
    photo: [{ file_id: id, file_unique_id: id, width: 1, height: 1 }],
    ...(caption !== undefined && { caption }),
  });
};

describe("media of the bot", () => {
  test("the photos of an album become one message with every file and caption", async () => {
    await mosaic.bot.handleUpdate(photo("a", "receipts"));
    await mosaic.bot.handleUpdate(photo("b"));
    expect(files).toHaveLength(0);
    await Bun.sleep(1600);
    expect(files).toHaveLength(1);
    expect(files[0]?.text).toBe("receipts");
    expect(files[0]?.files.map((file) => file.fileName)).toEqual(["photo-a.jpg", "photo-b.jpg"]);
  });

  test("a video note and an audio file are heard, the caption comes along", async () => {
    fake.addFile("note", new Uint8Array([1]));
    fake.addFile("song", new Uint8Array([2]));
    await mosaic.bot.handleUpdate(
      message({
        video_note: { file_id: "note", file_unique_id: "n", length: 1, duration: 3 },
      }),
    );
    await mosaic.bot.handleUpdate(
      message({
        audio: { file_id: "song", file_unique_id: "s", duration: 9, mime_type: "audio/mp4" },
        caption: "meeting",
      }),
    );
    expect(voices.map((voice) => voice.audio.mime)).toEqual(["video/mp4", "audio/mp4"]);
    expect(voices[1]?.caption).toBe("meeting");
  });

  test("several options are ticked in the card and sent together", async () => {
    const keyboard = [
      [{ text: "☐ tea", callback_data: `mq:${CALL}:0:0` }],
      [{ text: "☐ milk", callback_data: `mq:${CALL}:0:1` }],
      [{ text: "Done", callback_data: `ms:${CALL}:0` }],
    ];
    const press = (data: string) => ({
      update_id: (updateId += 1),
      callback_query: {
        id: "cb",
        chat_instance: "ci",
        from,
        data,
        message: {
          message_id: 7,
          date: 0,
          chat: privateChat,
          text: "What to buy?",
          reply_markup: { inline_keyboard: keyboard },
        },
      },
    });
    await mosaic.bot.handleUpdate(press(`mq:${CALL}:0:1`));
    const redrawn = JSON.stringify(fake.of("editMessageReplyMarkup")[0]?.payload["reply_markup"]);
    expect(redrawn).toContain("☑ milk");
    expect(redrawn).toContain("☐ tea");
    expect(redrawn).toContain(`ms:${CALL}:2`);

    await mosaic.bot.handleUpdate(press(`ms:${CALL}:0`));
    expect(answers).toHaveLength(0);
    await mosaic.bot.handleUpdate(press(`ms:${CALL}:3`));
    expect(answers).toEqual([[0, 1]]);
  });

  test("the bot speaks the language of the profile", async () => {
    await mosaic.bot.handleUpdate(
      message({ text: "/help", entities: [{ type: "bot_command", offset: 0, length: 5 }] }),
    );
    locale = "en";
    await mosaic.bot.handleUpdate(
      message({ text: "/help", entities: [{ type: "bot_command", offset: 0, length: 5 }] }),
    );
    const [russian, english] = fake.of("sendMessage").map((call) => String(call.payload["text"]));
    expect(russian).toContain("Пишите");
    expect(english).toContain("Write a message");
  });
});
