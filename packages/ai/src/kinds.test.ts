import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import {
  CachedModelsSchema,
  type Connection,
  createModelGateway,
  createRoleClient,
  detectedOf,
  type ModelOption,
  ProviderRegistry,
  type RoleConfig,
  rolesFitting,
  sniffAudio,
  UsageMeter,
  type UsageRecord,
} from "./index.ts";
import { oggOpus } from "./testing/ogg.ts";

// Every answer below is a trimmed copy of the shape the provider documents or publishes

const registry = new ProviderRegistry();

interface Asked {
  method: string;
  path: string;
  headers: Headers;
  body: unknown;
}

const asked: Asked[] = [];
const routes = new Map<string, unknown>();
let server: ReturnType<typeof Bun.serve>;
let origin: string;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const { pathname } = new URL(request.url);
      const body: unknown = request.method === "POST" ? await request.json() : null;
      asked.push({ method: request.method, path: pathname, headers: request.headers, body });
      const route = routes.get(pathname);
      if (route === undefined) return Response.json({ error: "no route" }, { status: 404 });
      return Response.json(typeof route === "function" ? route(body) : route);
    },
  });
  origin = `http://127.0.0.1:${server.port}`;
});
afterAll(async () => {
  await server.stop(true);
});
beforeEach(() => {
  asked.length = 0;
  routes.clear();
});

const connection = (path: string, extra: Partial<Connection> = {}): Connection => ({
  baseUrl: `${origin}${path}`,
  apiKey: "test-key-1234567",
  options: {},
  fetch: (input, init) => fetch(input, init),
  timeoutMs: 5_000,
  ...extra,
});

const list = (kind: string, path: string, extra?: Partial<Connection>): Promise<ModelOption[]> =>
  registry.adapterFor(kind).listModels(connection(path, extra));

const balanceOf = async (kind: string, path: string) =>
  registry.adapterFor(kind).balance?.(connection(path));

const byId = (models: ModelOption[], id: string): ModelOption | undefined =>
  models.find((model) => model.id === id);

describe("the kinds of the core", () => {
  test("each stands in a group of the picker and only Ollama may open a private address", () => {
    const kinds = registry.kinds();
    expect(kinds.filter((kind) => kind.group === "other")).toEqual([]);
    expect(kinds.filter((kind) => kind.privateAddress).map((kind) => kind.kind)).toEqual([
      "ollama",
    ]);
    expect(kinds.filter((kind) => kind.keyOptional).map((kind) => kind.kind)).toEqual(["ollama"]);
    expect(kinds.find((kind) => kind.kind === "yandex")?.params.map((param) => param.key)).toEqual([
      "folderId",
    ]);
  });

  test("a module cannot ask for a private address", () => {
    const greedy = {
      id: "acme",
      label: "Acme",
      baseUrl: null,
      editableUrl: true,
      privateAddress: true,
    };
    const remove = registry.register(greedy, "acme");
    try {
      expect(registry.adapterFor("acme")).toMatchObject({ privateAddress: false, group: "other" });
    } finally {
      remove();
    }
  });
});

describe("Polza", () => {
  test("reads types, capabilities and rouble prices from the list", async () => {
    routes.set("/api/v1/models", {
      data: [
        {
          id: "acme/chat",
          type: "chat",
          architecture: { input_modalities: ["text", "image", "file"] },
          context_length: 200_000,
          supported_parameters: ["tools", "reasoning"],
          top_provider: {
            pricing: {
              prompt_per_million: "100.5",
              completion_per_million: "400",
              input_cache_read_per_million: null,
              currency: "RUB",
            },
          },
        },
        {
          id: "acme/stt",
          type: "stt",
          architecture: { input_modalities: ["audio"] },
          context_length: null,
          top_provider: { pricing: { stt_per_minute: "0.6", currency: "RUB" } },
        },
        { id: "acme/embed", type: "embedding" },
      ],
    });
    const models = await list("polza", "/api/v1");
    expect(models.map((model) => model.id)).toEqual(["acme/chat", "acme/stt"]);
    expect(byId(models, "acme/chat")).toMatchObject({
      vision: true,
      pdf: true,
      audio: false,
      tools: true,
      reasoning: true,
      contextTokens: 200_000,
      prices: { inputPerM: 100.5, outputPerM: 400, cachedPerM: null, currency: "RUB" },
    });
    expect(byId(models, "acme/stt")).toMatchObject({
      stt: true,
      prices: { perSecond: 0.01, currency: "RUB" },
    });
    // the prices survive the trip through the database
    const [stored] = CachedModelsSchema.parse(JSON.parse(JSON.stringify(models)));
    expect(stored?.prices?.currency).toBe("RUB");
  });

  test("asks the second version of the balance", async () => {
    routes.set("/api/v2/balance", { amount: "120.50000000", available: "100.00000000" });
    expect(await balanceOf("polza", "/api/v1")).toEqual({
      available: true,
      lines: ["100 RUB available", "120.5 RUB on the balance"],
    });
  });
});

describe("AITunnel", () => {
  test("takes capabilities and prices from the public catalogue", async () => {
    routes.set("/public/aitunnel/models", {
      chat: {
        "acme-chat": {
          modalities: { input: ["text", "image"] },
          context_size: 128_000,
          prompt_cost: 200,
          completion_cost: 800,
          cache_discount: 0.9,
        },
      },
      speech: { "tts-1": {} },
      transcriptions: { "acme-stt": { duration_cost: 0.3 } },
    });
    const models = await list("aitunnel", "/v1");
    const chat = byId(models, "acme-chat");
    expect(chat).toMatchObject({ vision: true, contextTokens: 128_000 });
    expect(chat?.prices?.cachedPerM).toBeCloseTo(20);
    expect(byId(models, "acme-stt")?.prices?.perSecond).toBeCloseTo(0.005);
    expect(byId(models, "tts-1")).toBeDefined();
  });

  test("the balance names what is left to the key", async () => {
    routes.set("/v1/aitunnel/balance", { balance: 500, budget: 0 });
    expect(await balanceOf("aitunnel", "/v1")).toEqual({
      available: false,
      lines: ["500 RUB", "0 RUB left to this key"],
    });
  });

  test("asks Opus only from the voices that make it", () => {
    const format = registry.adapterFor("aitunnel").speechFormat;
    expect([format?.("tts-1-hd"), format?.("gpt-4o-mini-tts")]).toEqual(["opus", "mp3"]);
  });
});

describe("ProxyAPI", () => {
  test("a key with a budget shows what is left of it", async () => {
    routes.set("/proxyapi/balance", { balance: 37.66, budget: { limit: 50, used: 12.34 } });
    expect(await balanceOf("proxyapi", "/v1")).toEqual({
      available: true,
      lines: ["37.66 RUB left of the budget of this key, 50 RUB"],
    });
  });
});

const metadata = (type: string, input: number, output: number) => ({
  type,
  input_modalities: ["text"],
  prompt_tokens_cost: input,
  generated_tokens_cost: output,
  is_billable: true,
});

describe("Cloud.ru", () => {
  test("reads rouble prices, per second for recognition, and none where the list has zeros", async () => {
    routes.set("/v1/models", {
      data: [
        {
          id: "acme/llm",
          context_length: 64_000,
          function_calling: true,
          reasoning: null,
          metadata: metadata("llm", 15.86, 61),
        },
        { id: "acme/unpriced", metadata: metadata("llm", 0, 0) },
        { id: "acme/whisper", metadata: metadata("audio-to-text", 0, 0.0061) },
        { id: "acme/embed", metadata: metadata("embedder", 1, 0) },
      ],
    });
    const models = await list("cloudru", "/v1");
    expect(models.map((model) => model.id)).toEqual(["acme/llm", "acme/unpriced", "acme/whisper"]);
    expect(byId(models, "acme/llm")).toMatchObject({
      tools: true,
      contextTokens: 64_000,
      prices: { inputPerM: 15.86, outputPerM: 61, currency: "RUB" },
    });
    expect(byId(models, "acme/unpriced")?.prices).toBeUndefined();
    expect(byId(models, "acme/whisper")).toMatchObject({
      stt: true,
      prices: { perSecond: 0.0061 },
    });
  });
});

describe("Yandex AI Studio", () => {
  test("sends the key as Api-Key with the folder and prices the models it knows", async () => {
    routes.set("/v1/models", {
      data: [
        { id: "gpt://b1gacme/yandexgpt-5.1/latest" },
        { id: "gpt://b1gacme/unheard-of/latest" },
        { id: "emb://b1gacme/text-search-doc/latest" },
      ],
    });
    const models = await list("yandex", "/v1", { params: { folderId: "b1gacme" } });
    expect(asked[0]?.headers.get("authorization")).toBe("Api-Key test-key-1234567");
    expect(asked[0]?.headers.get("openai-project")).toBe("b1gacme");
    expect(models.map((model) => model.id)).toEqual([
      "art://b1gacme/aliceai-image-art-3.0",
      "gpt://b1gacme/unheard-of/latest",
      "gpt://b1gacme/yandexgpt-5.1/latest",
    ]);
    expect(byId(models, "gpt://b1gacme/yandexgpt-5.1/latest")?.prices).toMatchObject({
      inputPerM: 800,
      outputPerM: 800,
      currency: "RUB",
    });
    expect(byId(models, "gpt://b1gacme/unheard-of/latest")?.prices).toBeUndefined();
  });
});

describe("VseGPT", () => {
  test("turns prices per thousand into per million and takes none from models billed by characters", async () => {
    routes.set("/v1/models", {
      data: [
        {
          id: "acme/new",
          pricing: { prompt: "0.15", completion: "0.60" },
          context_length: "128000",
          features: ["tools", "vision"],
        },
        { id: "openai/gpt-4o", pricing: { prompt: "1.00", completion: "1.00" }, features: [] },
        { id: "stt-openai/whisper-1", pricing: { prompt: "1.00", completion: "0.00" } },
        { id: "emb-openai/text-embedding-3-small" },
      ],
    });
    const models = await list("vsegpt", "/v1");
    expect(models.map((model) => model.id)).toEqual([
      "acme/new",
      "openai/gpt-4o",
      "stt-openai/whisper-1",
    ]);
    expect(byId(models, "acme/new")).toMatchObject({
      vision: true,
      tools: true,
      contextTokens: 128_000,
      prices: { inputPerM: 150, outputPerM: 600, currency: "RUB" },
    });
    expect(byId(models, "openai/gpt-4o")?.prices).toBeUndefined();
    expect(byId(models, "stt-openai/whisper-1")).toMatchObject({ stt: true });
  });

  test("credits are roubles", async () => {
    routes.set("/v1/balance", { status: "ok", data: { credits: "10.75" } });
    expect(await balanceOf("vsegpt", "/v1")).toEqual({ available: true, lines: ["10.75 RUB"] });
  });
});

describe("Ollama", () => {
  test("asks what each model can do, drops embeddings and calls local models free", async () => {
    routes.set("/v1/models", {
      data: [{ id: "acme:8b" }, { id: "embed:latest" }, { id: "big:120b-cloud" }],
    });
    routes.set("/api/show", (body: { model: string }) =>
      body.model === "embed:latest"
        ? { capabilities: ["embedding"] }
        : { capabilities: ["completion", "tools", "vision"], parameters: "num_ctx 8192\nstop x" },
    );
    const models = await list("ollama", "/v1", { apiKey: "" });
    expect(models.map((model) => model.id)).toEqual(["acme:8b", "big:120b-cloud"]);
    expect(byId(models, "acme:8b")).toMatchObject({
      vision: true,
      tools: true,
      contextTokens: 8192,
      prices: { inputPerM: 0, outputPerM: 0 },
    });
    expect(byId(models, "big:120b-cloud")?.prices).toBeUndefined();
    expect(asked.every((request) => request.headers.get("authorization") === null)).toBe(true);
  });

  test("a speech model is listed for the voice of answers and asked for WAV with no voice", async () => {
    routes.set("/v1/models", { data: [{ id: "phonon:latest" }] });
    routes.set("/api/show", { capabilities: ["speech"] });
    const spoken = byId(await list("ollama", "/v1", { apiKey: "" }), "phonon:latest");
    expect(spoken && rolesFitting(spoken)).toEqual(["tts"]);

    asked.length = 0;
    routes.set("/v1/audio/speech", {});
    await registry.adapterFor("ollama").speech?.(connection("/v1", { apiKey: "" }), {
      text: "hello",
      voice: "alloy",
      speed: 1.5,
      model: "phonon:latest",
    });
    expect(asked[0]?.body).toEqual({
      model: "phonon:latest",
      input: "hello",
      response_format: "wav",
    });
  });
});

const call = (id: string) => ({
  id,
  type: "function" as const,
  function: { name: "find", arguments: "{}" },
});

describe("Google Gemini", () => {
  test("strips the prefix of the ids and leaves out what the hub cannot call", async () => {
    routes.set("/v1beta/openai/models", {
      data: [
        { id: "models/gemini-3.5-flash" },
        { id: "models/gemini-embedding-001" },
        { id: "models/gemini-2.5-flash-image" },
      ],
    });
    const models = await list("gemini", "/v1beta/openai");
    expect(models.map((model) => model.id)).toEqual(["gemini-2.5-flash-image", "gemini-3.5-flash"]);
    expect(byId(models, "gemini-3.5-flash")).toMatchObject({
      vision: true,
      audio: true,
      reasoning: true,
    });
  });

  test("lists the models that speak apart from those that talk", async () => {
    routes.set("/v1beta/openai/models", { data: [{ id: "models/gemini-3.8-flash-tts" }] });
    const spoken = byId(await list("gemini", "/v1beta/openai"), "gemini-3.8-flash-tts");
    expect(spoken && rolesFitting(spoken)).toEqual(["tts"]);
  });

  test("hears an Ogg recording through generateContent and counts its tokens", async () => {
    routes.set("/v1beta/models/gemini-3.5-flash:generateContent", {
      candidates: [{ content: { parts: [{ text: " buy milk " }] } }],
      usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 3, thoughtsTokenCount: 2 },
    });
    const heard = await registry.adapterFor("gemini").transcribe?.(connection("/v1beta/openai"), {
      audio: oggOpus({ seconds: 3 }),
      language: "ru",
      model: "gemini-3.5-flash",
    });
    expect(heard).toMatchObject({
      text: "buy milk",
      costRub: null,
      usage: { prompt_tokens: 40, completion_tokens: 5 },
    });
    expect(asked[0]?.headers.get("x-goog-api-key")).toBe("test-key-1234567");
    expect(JSON.stringify(asked[0]?.body)).toContain('"mime_type":"audio/ogg"');
  });

  test("speaks WAV, putting a header on bare samples", async () => {
    routes.set("/v1beta/models/gemini-2.5-flash-preview-tts:generateContent", {
      candidates: [
        {
          content: {
            parts: [
              {
                inlineData: {
                  mimeType: "audio/L16;codec=pcm;rate=24000",
                  data: Buffer.from([1, 0, 2, 0]).toString("base64"),
                },
              },
            ],
          },
        },
      ],
    });
    const spoken = await registry.adapterFor("gemini").speech?.(connection("/v1beta/openai"), {
      text: "hello",
      voice: "alloy",
      speed: 1,
      model: "gemini-2.5-flash-preview-tts",
    });
    expect(sniffAudio(spoken?.audio ?? new Uint8Array())).toBe("wav");
    expect(spoken?.audio.byteLength).toBe(48);
    expect(JSON.stringify(asked[0]?.body)).toContain('"voiceName":"Kore"');
  });

  test("a step another model began is sent with the placeholder Google gives for it", async () => {
    const events = [
      { choices: [{ index: 0, delta: { content: "ok" }, finish_reason: "stop" }] },
    ].map((event) => `data: ${JSON.stringify(event)}\n\n`);
    const bodies: string[] = [];
    const gateway = createModelGateway(
      createRoleClient(config("gemini", "gemini-3.5-flash"), {
        providers: registry,
        guardedFetch: async (_input, init) => {
          bodies.push(String(init?.body));
          return new Response(`${events.join("")}data: [DONE]\n\n`, {
            headers: { "content-type": "text/event-stream" },
          });
        },
        timeoutMs: 5_000,
      }),
    );
    await gateway.complete(
      {
        messages: [
          { role: "assistant", content: null, tool_calls: [call("a"), call("b")] },
          { role: "tool", tool_call_id: "a", content: "{}" },
          { role: "tool", tool_call_id: "b", content: "{}" },
        ],
      },
      new AbortController().signal,
    );
    expect(bodies[0]?.match(/skip_thought_signature_validator/g)).toHaveLength(1);
    expect(bodies[0]).toContain('"id":"a","type":"function"');
  });
});

const config = (kind: string, model: string, extra: Partial<RoleConfig> = {}): RoleConfig => ({
  providerId: "p1",
  kind,
  baseUrl: `${origin}/v1`,
  apiKey: "test-key-1234567",
  options: {},
  model,
  detected: { vision: false, search: false, pdf: false, audio: false },
  overrides: {},
  thinking: null,
  prices: { inputPerM: null, cachedPerM: null, outputPerM: null },
  ...extra,
});

describe("the price of a call by the list of the provider", () => {
  const listed = detectedOf({
    id: "m",
    vision: false,
    search: false,
    pdf: false,
    audio: false,
    tools: null,
    stt: false,
    prices: { inputPerM: 100, cachedPerM: null, outputPerM: 400, currency: "RUB" },
  });
  const usage = { prompt_tokens: 1_000_000, completion_tokens: 0, total_tokens: 1_000_000 };

  const spent = async (extra: Partial<RoleConfig>): Promise<UsageRecord | undefined> => {
    const rows: UsageRecord[] = [];
    const meter = new UsageMeter(
      { record: async (row) => void rows.push(row) },
      { rubPerUsd: () => 100 },
    );
    const role = createRoleClient(config("cloudru", "m", extra), {
      providers: registry,
      guardedFetch: (input, init) => fetch(input, init),
      timeoutMs: 5_000,
    });
    await meter.add(role, usage);
    return rows[0];
  };

  test("stands in for a cost nobody reported, in roubles", async () => {
    expect(await spent({ detected: listed })).toMatchObject({ costRub: 100, costUsd: 1 });
  });

  test("gives way to what the owner typed in roubles", async () => {
    const typed = { inputPerM: 50, cachedPerM: null, outputPerM: 50, currency: "RUB" } as const;
    expect(await spent({ detected: listed, prices: typed })).toMatchObject({
      costRub: 50,
      costUsd: 0.5,
    });
  });

  test("gives way to what the owner typed, which is in dollars by default", async () => {
    expect(
      await spent({ detected: listed, prices: { inputPerM: 2, cachedPerM: null, outputPerM: 2 } }),
    ).toMatchObject({ costUsd: 2, costRub: 200 });
  });
});
