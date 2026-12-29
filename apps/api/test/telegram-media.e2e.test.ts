import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { TINY_PNG } from "@mosaic/media/testing";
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
let cookie = "";
let providerId = "";
const OWNER = Number(OWNER_TELEGRAM_ID);
const SECRET = webhookSecret(Buffer.alloc(32).toString("base64"));

const call = apiCall(
  () => api.base,
  () => cookie,
);

const setRole = async (role: string, model: string): Promise<void> => {
  expect((await call("PUT", `/api/ai/roles/${role}`, { providerId, model })).status).toBe(200);
};

beforeAll(async () => {
  fake = startFakeOpenAi();
  api = await startApi({ worker: true });
  cookie = await signIn(api);
  providerId = z.object({ id: z.string() }).parse(
    await (
      await call("POST", "/api/ai/providers", {
        kind: "custom",
        name: "Local",
        baseUrl: fake.url,
        apiKey: "sk-owner-secret-key-123",
      })
    ).json(),
  ).id;
  fake.route("/models", { data: [{ id: "model-a" }, { id: "eyes" }] });
  await setRole("chat", "model-a");
}, 180_000);

afterAll(async () => {
  await api?.stop();
  await fake?.stop();
}, 60_000);

beforeEach(() => {
  api.telegram.clear();
  fake.requests.length = 0;
  // a scripted answer nobody asked for must not reach the next test
  fake.clearScript();
});

let updateId = 5000;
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

const sent = (method: string): string[] =>
  (method === "sendMessage" ? api.telegram.messages() : api.telegram.of(method)).map((item) =>
    textOf(item.payload),
  );

const count = async (sql: string): Promise<number> =>
  Number((await api.admin.query(sql)).rows[0]?.n ?? 0);

const chatBodies = (): string[] =>
  fake.requests
    .filter((item) => item.path.endsWith("/chat/completions"))
    .map((item) => JSON.stringify(item.body));

describe("the bot takes files and voice", () => {
  test("a photo with a caption becomes an attachment of the owner's message and is described by the vision role", async () => {
    await setRole("vision", "eyes");
    api.telegram.addFile("photo-big", TINY_PNG);
    fake.script({ text: "A receipt: coffee 4.50" }, { text: "Coffee, 4.50" });
    expect(
      (
        await deliver({
          caption: "what did I pay",
          photo: [
            { file_id: "photo-small", file_unique_id: "s", width: 90, height: 90 },
            { file_id: "photo-big", file_unique_id: "b", width: 800, height: 800 },
          ],
        })
      ).status,
    ).toBe(200);
    await until(
      () => sent("editMessageText").some((text) => text === "Coffee, 4.50"),
      "the answer",
    );

    const artifact = (
      await api.admin.query(
        `SELECT kind, source, source_ref, mime FROM artifact WHERE source_ref = 'telegram'`,
      )
    ).rows[0];
    expect(artifact).toMatchObject({ kind: "image", source: "owner", mime: "image/png" });
    const message = (
      await api.admin.query(
        `SELECT text, channel, parts FROM message WHERE role = 'user' ORDER BY id DESC LIMIT 1`,
      )
    ).rows[0];
    expect(message).toMatchObject({ text: "what did I pay", channel: "telegram" });
    expect(JSON.stringify(message?.parts)).toContain('"type":"attachment"');
    // the chat model has no vision, it gets the description
    expect(chatBodies().at(-1)).toContain("A receipt: coffee 4.50");
  });

  test("a csv document is stored and read", async () => {
    api.telegram.addFile("doc-1", new TextEncoder().encode("item,price\ntea,3\ncake,5\n"));
    fake.script({ text: "Eight in total" });
    await deliver({
      document: {
        file_id: "doc-1",
        file_unique_id: "d1",
        file_name: "bill.csv",
        mime_type: "text/csv",
      },
    });
    await until(
      () => sent("editMessageText").some((text) => text === "Eight in total"),
      "the answer",
    );
    expect(chatBodies().at(-1)).toContain("| cake | 5 |");
    expect(
      await count(
        `SELECT count(*)::int AS n FROM artifact WHERE title = 'bill.csv' AND kind = 'table'`,
      ),
    ).toBe(1);
  });

  test("a voice message is transcribed, shown back as text and not stored", async () => {
    await setRole("voice", "whisper-1");
    fake.respond("/audio/transcriptions", { text: "buy milk tomorrow" });
    api.telegram.addFile("voice-1", new Uint8Array([79, 103, 103, 83, 1, 2, 3]));
    const artifacts = await count(`SELECT count(*)::int AS n FROM artifact`);
    fake.script({ text: "Noted: milk" });
    await deliver({
      voice: { file_id: "voice-1", file_unique_id: "v1", duration: 4, mime_type: "audio/ogg" },
    });
    await until(() => sent("editMessageText").some((text) => text === "Noted: milk"), "the answer");

    expect(sent("sendMessage")).toContain("Расшифровка: buy milk tomorrow");
    const message = (
      await api.admin.query(
        `SELECT text, parts FROM message WHERE role = 'user' ORDER BY id DESC LIMIT 1`,
      )
    ).rows[0];
    expect(message?.text).toBe("buy milk tomorrow");
    expect(message?.parts).toEqual([
      { type: "voice", telegramFileId: "voice-1", durationSeconds: 4 },
      { type: "telegram", messageId: expect.any(Number) },
    ]);
    // the recording is gone: no artifact, no audio kept
    expect(await count(`SELECT count(*)::int AS n FROM artifact`)).toBe(artifacts);
    expect(
      await count(
        `SELECT count(*)::int AS n FROM ai_usage WHERE role = 'voice' AND source = 'voice:telegram'`,
      ),
    ).toBe(1);
  });

  test("a voice message without a voice role says how to set it up and starts no run", async () => {
    await api.admin.query(`DELETE FROM ai_assignment WHERE role = 'voice'`);
    api.telegram.addFile("voice-2", new Uint8Array([1, 2, 3]));
    const runs = await count(`SELECT count(*)::int AS n FROM agent_run`);
    await deliver({ voice: { file_id: "voice-2", file_unique_id: "v2", duration: 2 } });
    await until(() => sent("sendMessage").some((text) => text.includes("Голос")), "the hint");
    expect(await count(`SELECT count(*)::int AS n FROM agent_run`)).toBe(runs);
  });

  test("a file the Bot API refuses for size is answered with the web link", async () => {
    const runs = await count(`SELECT count(*)::int AS n FROM agent_run`);
    await deliver({
      document: { file_id: "never-seen", file_unique_id: "x", file_name: "movie.mkv" },
    });
    await until(() => sent("sendMessage").some((text) => text.includes("20 МБ")), "the answer");
    expect(sent("sendMessage").join("\n")).toContain("http://localhost:3000");
    expect(await count(`SELECT count(*)::int AS n FROM agent_run`)).toBe(runs);
  });

  test("a program is refused with the catalog text", async () => {
    api.telegram.addFile("exe-1", new Uint8Array([77, 90, 0, 0]));
    await deliver({
      document: { file_id: "exe-1", file_unique_id: "e", file_name: "setup.exe" },
    });
    await until(
      () => sent("sendMessage").some((text) => text.includes("Такой файл приложить нельзя")),
      "the refusal",
    );
  });
});

const spoken = (): Array<Record<string, unknown>> =>
  fake.requests
    .filter((item) => item.path.endsWith("/audio/speech"))
    .map((item) => z.record(z.string(), z.unknown()).parse(item.body));
const replies = (mode: string) =>
  call("PUT", "/api/voice/replies", { mode, voice: "alloy", speed: 1.25 });
const quiet = (): Promise<void> =>
  until(
    async () =>
      (await count(
        "SELECT count(*)::int AS n FROM agent_run WHERE status IN ('queued','running')",
      )) === 0,
    "the runs to end",
  );

describe("answers aloud", () => {
  test("they are off until the owner turns them on", async () => {
    expect(await (await call("GET", "/api/voice/replies")).json()).toMatchObject({ mode: "never" });
    await setRole("tts", "model-a");
    fake.respond("/audio/speech", { fake: "opus" });
    fake.script({ text: "Written only." });
    await deliver({ text: "ответь голосом, что нового" });
    await until(() => sent("editMessageText").includes("Written only."), "the answer");
    await quiet();
    await Bun.sleep(300);
    expect(spoken()).toHaveLength(0);
    expect(api.telegram.of("sendVoice")).toHaveLength(0);
  });

  test("when asked, the answer comes as a voice message beside the text", async () => {
    expect((await replies("command")).status).toBe(200);
    fake.script({ text: "**All** quiet." });
    await deliver({ text: "ответь голосом, что нового" });
    await until(() => api.telegram.of("sendVoice").length === 1, "the voice message");
    expect(spoken()[0]).toMatchObject({
      input: "All quiet.",
      voice: "alloy",
      speed: 1.25,
      response_format: "opus",
    });
    expect(
      await count("SELECT count(*)::int AS n FROM ai_usage WHERE role = 'tts'"),
    ).toBeGreaterThanOrEqual(1);
  });

  test("a long answer is spoken as its summary", async () => {
    expect((await replies("always")).status).toBe(200);
    fake.script({ text: "A long line of the answer. ".repeat(40) }, { text: "In short: fine." });
    await deliver({ text: "расскажи подробно" });
    await until(() => api.telegram.of("sendVoice").length === 1, "the voice message");
    expect(spoken()[0]).toMatchObject({ input: "In short: fine." });
    expect(String(api.telegram.of("sendVoice")[0]?.payload["caption"])).toContain("коротко");
  });

  test("with SpeechKit as the voice the answer is synthesised there", async () => {
    const asked: Array<{ authorization: string; path: string; form: Record<string, string> }> = [];
    let status = 200;
    const speechKit = Bun.serve({
      port: 0,
      async fetch(request) {
        asked.push({
          authorization: request.headers.get("authorization") ?? "",
          path: new URL(request.url).pathname,
          form: Object.fromEntries(new URLSearchParams(await request.text())),
        });
        return status === 200
          ? new Response(new Uint8Array([79, 103, 103, 83]))
          : Response.json({ error_code: "UNAUTHORIZED" }, { status });
      },
    });
    const provider = z.object({ id: z.string() }).parse(
      await (
        await call("POST", "/api/ai/providers", {
          kind: "speechkit",
          name: "Voice",
          baseUrl: `http://127.0.0.1:${speechKit.port}`,
          apiKey: "AQVN-service-account-key",
        })
      ).json(),
    );
    expect(
      (await call("PUT", "/api/ai/roles/tts", { providerId: provider.id, model: "speechkit-v1" }))
        .status,
    ).toBe(200);
    await quiet();
    api.telegram.clear();
    fake.script({ text: "**Всё** спокойно." });
    await deliver({ text: "ответь голосом, что нового" });
    await until(() => api.telegram.of("sendVoice").length === 1, "the voice message");
    expect(asked[0]).toEqual({
      authorization: "Api-Key AQVN-service-account-key",
      path: "/speech/v1/tts:synthesize",
      form: {
        text: "Всё спокойно.",
        voice: "alena",
        speed: "1.25",
        lang: "ru-RU",
        format: "oggopus",
      },
    });

    // a refused key reads like any provider's refusal, and the text is still there
    status = 401;
    await quiet();
    api.telegram.clear();
    fake.script({ text: "Снова тихо." });
    await deliver({ text: "ответь голосом ещё раз" });
    await until(() => asked.length === 2, "the second request");
    await until(
      () => JSON.stringify(api.telegram.calls).includes("Снова тихо."),
      "the written answer",
    );
    await quiet();
    await Bun.sleep(300);
    expect(api.telegram.of("sendVoice")).toHaveLength(0);
    await speechKit.stop(true);
  });
});
