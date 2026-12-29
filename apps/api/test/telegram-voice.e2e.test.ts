import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { VOICE_QUEUE_NAME } from "@mosaic/agent/voice-later";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { oggOpus } from "@mosaic/ai/testing/ogg";
import { Queue } from "bullmq";
import { z } from "zod";
import { webhookSecret } from "../src/telegram/telegram.module.ts";
import { textOf } from "@mosaic/telegram/testing";
import {
  apiCall,
  type ApiHarness,
  OWNER_TELEGRAM_ID,
  postUpdate,
  signIn,
  startApi,
  until,
} from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let fake: FakeOpenAi;
let speechKit: ReturnType<typeof Bun.serve>;
let queue: Queue;
let speechStatus = 503;
let cookie = "";
let providerId = "";
const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));
const Created = z.object({ id: z.string() });

const call = apiCall(
  () => api.base,
  () => cookie,
);

const connect = async (body: Record<string, string>): Promise<string> =>
  Created.parse(await (await call("POST", "/api/ai/providers", body)).json()).id;

beforeAll(async () => {
  fake = startFakeOpenAi();
  speechKit = Bun.serve({
    port: 0,
    fetch: () =>
      speechStatus === 200
        ? Response.json({ result: "buy milk tomorrow" })
        : Response.json({ error_code: "INTERNAL" }, { status: speechStatus }),
  });
  api = await startApi({ worker: true });
  const notes = new URL("../../../modules/notes/", import.meta.url).pathname;
  expect(await api.installModule(notes, "trusted")).toBe("active");
  cookie = await signIn(api);
  fake.route("/models", { data: [{ id: "model-a" }] });
  providerId = await connect({
    kind: "custom",
    name: "Local",
    baseUrl: fake.url,
    apiKey: "sk-owner-secret-key-123",
  });
  expect((await call("PUT", "/api/ai/roles/chat", { providerId, model: "model-a" })).status).toBe(
    200,
  );
  queue = new Queue(VOICE_QUEUE_NAME, { connection: { url: api.redisUrl } });
}, 180_000);

afterAll(async () => {
  await queue?.close();
  await api?.stop();
  await fake?.stop();
  await speechKit?.stop(true);
}, 60_000);

beforeEach(() => {
  api.telegram.clear();
  fake.requests.length = 0;
  // a scripted answer nobody asked for must not reach the next test
  fake.clearScript();
});

let updateId = 7000;
const deliver = (message: Record<string, unknown>): Promise<Response> =>
  postUpdate(api, SECRET, {
    update_id: (updateId += 1),
    message: {
      message_id: updateId,
      date: 0,
      chat: { id: OWNER, type: "private", first_name: "Alex" },
      from: { id: OWNER, is_bot: false, first_name: "Alex" },
      ...message,
    },
  });

const rows = async (sql: string): Promise<Array<Record<string, unknown>>> =>
  (await api.admin.query(sql)).rows;

describe("voice without a way to hear it", () => {
  test("the voice message is kept as a note and transcribed later with SpeechKit", async () => {
    const speech = await connect({
      kind: "speechkit",
      name: "Speech",
      baseUrl: `http://127.0.0.1:${speechKit.port}`,
      apiKey: "AQVN-service-account-key",
    });
    expect(
      (await call("PUT", "/api/ai/roles/voice", { providerId: speech, model: "speechkit-v1" }))
        .status,
    ).toBe(200);
    api.telegram.addFile("voice-later", oggOpus({ seconds: 4 }));
    await deliver({
      voice: { file_id: "voice-later", file_unique_id: "vl", duration: 4, mime_type: "audio/ogg" },
    });
    await until(async () => (await queue.getDelayedCount()) === 1, "the queued transcription");
    expect((await rows("SELECT title, body FROM mod_notes.note"))[0]?.["title"]).toContain(
      "не расшифровано",
    );

    speechStatus = 200;
    const [job] = await queue.getDelayed();
    expect(JSON.stringify(job?.data)).toContain("voice-later");
    await job?.promote();
    await until(
      async () => (await rows("SELECT 1 FROM notification WHERE source = 'core'")).length > 0,
      "the notification",
    );
    const [note] = await rows("SELECT title, body FROM mod_notes.note");
    expect(note?.["title"]).not.toContain("не расшифровано");
    expect(note?.["body"]).toStartWith("buy milk tomorrow");
    expect(note?.["body"]).toContain("voice-later");
    expect((await rows("SELECT title FROM notification WHERE source = 'core'"))[0]?.["title"]).toBe(
      "Голосовое расшифровано",
    );
    const [usage] = await rows("SELECT cost_rub FROM ai_usage WHERE source = 'voice:later'");
    expect(Number(usage?.["cost_rub"])).toBeCloseTo(0.1626, 4);
    expect(
      await rows("SELECT 1 FROM audit_log WHERE action = 'tool.notes.update' AND actor = 'system'"),
    ).toHaveLength(1);
  });
});

describe("a chat model that hears", () => {
  test("the recording goes to it as input_audio when nothing transcribes", async () => {
    await api.admin.query("DELETE FROM ai_assignment WHERE role = 'voice'");
    expect(
      (
        await call("PUT", "/api/ai/roles/chat", {
          providerId,
          model: "model-a",
          capabilityOverrides: { audio: true },
        })
      ).status,
    ).toBe(200);
    api.telegram.addFile("wav-1", new TextEncoder().encode("RIFF0000WAVEfmt "));
    fake.script({ text: "I hear you" });
    await deliver({
      audio: { file_id: "wav-1", file_unique_id: "w1", duration: 2, mime_type: "audio/wav" },
    });
    await until(
      () => api.telegram.of("editMessageText").some((c) => textOf(c.payload) === "I hear you"),
      "the answer",
    );
    const asked = fake.requests.find((request) => request.path.endsWith("/chat/completions"));
    expect(JSON.stringify(asked?.body)).toContain('"type":"input_audio"');
    const [message] = await rows(
      "SELECT text FROM message WHERE role = 'user' ORDER BY id DESC LIMIT 1",
    );
    expect(message?.["text"]).toBe("Голосовое сообщение, 2 с, без расшифровки");
  });
});
