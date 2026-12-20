import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  type AiRuntime,
  createModelGateway,
  createRoleClient,
  ProviderRegistry,
  type RoleConfig,
  UsageMeter,
  type UsageRecord,
} from "@mosaic/ai";
import { type FakeOpenAi, startFakeOpenAi } from "@mosaic/ai/testing";
import { oggOpus } from "@mosaic/ai/testing/ogg";
import { speak } from "./speak.ts";
import { transcribe } from "./transcribe.ts";
import { voiceOf, withRecording } from "./voice.ts";

const runtime: AiRuntime = {
  providers: new ProviderRegistry(),
  guardedFetch: (input, init) => fetch(input, init),
  timeoutMs: 10_000,
};

interface Asked {
  path: string;
  query: Record<string, string>;
  authorization: string;
  bytes: number;
}

const asked: Asked[] = [];
let status = 200;
let speechKit: ReturnType<typeof Bun.serve>;
let fake: FakeOpenAi;

beforeAll(() => {
  fake = startFakeOpenAi();
  speechKit = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      asked.push({
        path: url.pathname,
        query: Object.fromEntries(url.searchParams),
        authorization: request.headers.get("authorization") ?? "",
        bytes: (await request.arrayBuffer()).byteLength,
      });
      return status === 200
        ? Response.json({ result: "купить молоко" })
        : Response.json({ error_code: "UNAUTHORIZED" }, { status });
    },
  });
});

afterAll(async () => {
  await speechKit.stop(true);
  await fake.stop();
});

beforeEach(() => {
  asked.length = 0;
  status = 200;
  fake.requests.length = 0;
  fake.clearScript();
});

const config = (overrides: Partial<RoleConfig> = {}): RoleConfig => ({
  providerId: "p1",
  kind: "custom",
  baseUrl: fake.url,
  apiKey: "sk-test",
  options: {},
  model: "fake-model",
  detected: { vision: false, search: false, pdf: false, audio: false },
  overrides: {},
  thinking: null,
  prices: { inputPerM: 1, cachedPerM: 0.1, outputPerM: 2 },
  ...overrides,
});

const speechKitRole = () =>
  createRoleClient(
    config({ kind: "speechkit", baseUrl: `http://localhost:${speechKit.port}` }),
    runtime,
  );

function metered(): { meter: UsageMeter; rows: UsageRecord[] } {
  const rows: UsageRecord[] = [];
  const sink = {
    record: async (row: UsageRecord): Promise<void> => {
      rows.push(row);
    },
  };
  return { meter: new UsageMeter(sink, { rubPerUsd: () => 100 }), rows };
}

const recording = (bytes: Uint8Array) => ({ bytes, fileName: "voice.ogg", mime: "audio/ogg" });
const WAV = new TextEncoder().encode("RIFF0000WAVEfmt ");
const wav = { bytes: WAV, fileName: "voice.wav", mime: "audio/wav" };

const hearing = () => createRoleClient(config({ overrides: { audio: true } }), runtime);
const paths = (): string[] => fake.requests.map((request) => request.path);
const sent = (): string[] => fake.requests.map((request) => JSON.stringify(request.body));

describe("recognition by SpeechKit", () => {
  test("the recording goes as the body and is priced by started units of fifteen seconds", async () => {
    const { meter, rows } = metered();
    const ogg = oggOpus({ seconds: 20 });
    expect(await transcribe(speechKitRole(), meter, recording(ogg))).toBe("купить молоко");
    expect(asked).toEqual([
      {
        path: "/speech/v1/stt:recognize",
        query: { topic: "general", format: "oggopus", lang: "ru-RU" },
        authorization: "Api-Key sk-test",
        bytes: ogg.byteLength,
      },
    ]);
    expect(rows[0]?.costRub).toBeCloseTo(0.3252, 6);
    expect(rows[0]?.costUsd).toBeCloseTo(0.003252, 8);
  });

  test("the language of an English owner is asked for", async () => {
    await transcribe(
      speechKitRole(),
      metered().meter,
      recording(oggOpus({ seconds: 3 })),
      undefined,
      "en",
    );
    expect(asked[0]?.query["lang"]).toBe("en-US");
  });

  test("what the synchronous API would refuse is refused before anything is sent", async () => {
    const cases = [
      [oggOpus({ seconds: 31 }), "VOICE_TOO_LONG"],
      [oggOpus({ seconds: 10, bytes: 1024 * 1024 }), "VOICE_TOO_LONG"],
      [oggOpus({ seconds: 3, channels: 2 }), "VOICE_FORMAT_UNSUPPORTED"],
      [new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0]), "VOICE_FORMAT_UNSUPPORTED"],
    ] as const;
    for (const [bytes, code] of cases) {
      await expect(transcribe(speechKitRole(), metered().meter, recording(bytes))).rejects.toThrow(
        expect.objectContaining({ code }),
      );
    }
    expect(asked).toHaveLength(0);
  });

  test("a refused key reads like any provider's refusal", async () => {
    status = 401;
    await expect(
      transcribe(speechKitRole(), metered().meter, recording(oggOpus({ seconds: 3 }))),
    ).rejects.toThrow(expect.objectContaining({ code: "AI_PROVIDER_AUTH" }));
  });
});

describe("recognition by an OpenAI-compatible provider", () => {
  test("a model that hears is handed the recording as input_audio", async () => {
    const { meter, rows } = metered();
    fake.script({ text: "buy milk" });
    expect(await transcribe(hearing(), meter, wav)).toBe("buy milk");
    expect(paths()).toEqual(["/chat/completions"]);
    expect(JSON.stringify(fake.requests[0]?.body)).toContain('"type":"input_audio"');
    expect(rows[0]).toMatchObject({ promptTokens: 10, completionTokens: 5 });
  });

  test("transcription is the way back when that does not work", async () => {
    fake.respond("/audio/transcriptions", { text: "buy bread" });
    fake.script({ status: 400 });
    expect(await transcribe(hearing(), metered().meter, wav)).toBe("buy bread");
    expect(paths()).toContain("/audio/transcriptions");
  });

  test("tokens in the usage are priced, a length alone leaves the price unknown", async () => {
    const role = createRoleClient(config(), runtime);
    const { meter, rows } = metered();
    fake.respond("/audio/transcriptions", {
      text: "one",
      usage: { type: "tokens", input_tokens: 1000, output_tokens: 500, total_tokens: 1500 },
    });
    await transcribe(role, meter, wav);
    fake.respond("/audio/transcriptions", { text: "two", usage: { type: "duration", seconds: 4 } });
    await transcribe(role, meter, wav);
    expect(rows[0]).toMatchObject({ promptTokens: 1000, completionTokens: 500, costUsd: 0.002 });
    expect(rows[1]).toMatchObject({ costUsd: null, costRub: null });
  });

  test("a price in roubles without tokens is recorded as roubles, not made free", async () => {
    const { meter, rows } = metered();
    fake.respond("/audio/transcriptions", {
      text: "three",
      usage: { durationSeconds: 4, cost: 0.4, cost_rub: 0.4 },
    });
    await transcribe(createRoleClient(config(), runtime), meter, wav);
    expect(rows[0]).toMatchObject({ costRub: 0.4, costUsd: 0.004 });
  });
});

const answering = (headers: Record<string, string>, bodies: string[]): AiRuntime => ({
  ...runtime,
  guardedFetch: async (_input, init) => {
    bodies.push(String(init?.body));
    return new Response(new Uint8Array([1, 2, 3]), { headers });
  },
});

describe("what the kinds of the core do with audio", () => {
  const clip = { text: "hi", voice: "alloy", speed: 1 };

  test("Ollama is not sent a recording it cannot read", async () => {
    const role = createRoleClient(config({ kind: "ollama" }), runtime);
    await expect(
      transcribe(role, metered().meter, recording(oggOpus({ seconds: 3 }))),
    ).rejects.toThrow(expect.objectContaining({ code: "VOICE_FORMAT_UNSUPPORTED" }));
    expect(fake.requests).toHaveLength(0);
    fake.respond("/audio/transcriptions", { text: "four" });
    expect(await transcribe(role, metered().meter, wav)).toBe("four");
  });

  test("a provider that cannot speak says so before anything is sent", async () => {
    const bodies: string[] = [];
    const role = createRoleClient(config({ kind: "yandex" }), answering({}, bodies));
    await expect(speak(role, metered().meter, clip)).rejects.toThrow(
      expect.objectContaining({ code: "VOICE_SYNTHESIS_UNSUPPORTED" }),
    );
    expect(bodies).toEqual([]);
  });

  test("the cost of speech is read from the header, the format is the one the kind can make", async () => {
    const bodies: string[] = [];
    const role = createRoleClient(
      config({ kind: "aitunnel", model: "gpt-4o-mini-tts" }),
      answering({ "cost-rub": "0.25" }, bodies),
    );
    const { meter, rows } = metered();
    expect(await speak(role, meter, clip)).toEqual(new Uint8Array([1, 2, 3]));
    expect(bodies[0]).toContain('"response_format":"mp3"');
    expect(rows[0]).toMatchObject({ costRub: 0.25, costUsd: 0.0025 });
  });

  test("the cost of recognition is read from the header when the answer names none", async () => {
    const role = createRoleClient(config({ kind: "proxyapi" }), {
      ...runtime,
      guardedFetch: async () =>
        Response.json({ text: "six" }, { headers: { "x-cost-rub": "0.5" } }),
    });
    const { meter, rows } = metered();
    expect(await transcribe(role, meter, wav)).toBe("six");
    expect(rows[0]).toMatchObject({ costRub: 0.5, costUsd: 0.005 });
  });

  test("speech of a model at home is recorded as free", async () => {
    const role = createRoleClient(config({ kind: "ollama" }), answering({}, []));
    const { meter, rows } = metered();
    await speak(role, meter, clip);
    expect(rows[0]).toMatchObject({ completionTokens: 0, costUsd: 0 });
  });

  test("the owner's price per second replaces the one written into SpeechKit", async () => {
    const role = createRoleClient(
      config({
        kind: "speechkit",
        baseUrl: `http://localhost:${speechKit.port}`,
        prices: {
          inputPerM: null,
          cachedPerM: null,
          outputPerM: null,
          perSecond: 0.1,
          currency: "RUB",
        },
      }),
      runtime,
    );
    const { meter, rows } = metered();
    await transcribe(role, meter, recording(oggOpus({ seconds: 20 })));
    // two started units of fifteen seconds
    expect(rows[0]?.costRub).toBeCloseTo(3);
  });

  test("a recording priced by the second is measured when the answer names no length", async () => {
    const detected = {
      vision: false,
      search: false,
      pdf: false,
      audio: false,
      prices: {
        inputPerM: null,
        cachedPerM: null,
        outputPerM: null,
        currency: "RUB" as const,
        perSecond: 0.01,
      },
    };
    const role = createRoleClient(
      config({
        kind: "cloudru",
        detected,
        prices: { inputPerM: null, cachedPerM: null, outputPerM: null },
      }),
      runtime,
    );
    const { meter, rows } = metered();
    fake.respond("/audio/transcriptions", { text: "five" });
    await transcribe(role, meter, recording(oggOpus({ seconds: 20 })));
    expect(rows[0]?.costRub).toBeCloseTo(0.2);
  });
});

describe("a recording in the chat", () => {
  const content = withRecording("buy milk", { bytes: WAV, format: "wav" });
  const messages = [{ role: "user" as const, content }];
  const ask = (audio: boolean) =>
    createModelGateway(createRoleClient(config({ overrides: { audio } }), runtime)).complete(
      { messages },
      new AbortController().signal,
    );

  test("a deaf model gets the words alone", async () => {
    fake.script({ text: "ok" });
    await ask(false);
    expect(sent()[0]).not.toContain("input_audio");
    expect(sent()[0]).toContain("buy milk");
  });

  test("a model that refuses the recording is asked again without it", async () => {
    fake.script({ status: 400 }, { text: "ok" });
    expect((await ask(true)).content).toBe("ok");
    expect(sent()).toHaveLength(2);
    expect(sent()[0]).toContain("input_audio");
    expect(sent()[1]).not.toContain("input_audio");
  });

  test("the way back to a voice message is read from the parts of a message", () => {
    const part = { type: "voice", telegramFileId: "voice-1", durationSeconds: 4 };
    expect(voiceOf([{ type: "screen" }, part])).toEqual({ ...part, type: "voice" });
    expect(voiceOf(null)).toBeNull();
  });
});
