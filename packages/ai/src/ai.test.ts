import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "@mosaic/core";
import {
  AiErrors,
  type AiRuntime,
  costOf,
  fetchRubPerUsd,
  CapabilityOverridesSchema,
  ProviderRegistry,
  createEndpointGuard,
  effectiveCapabilities,
  createModelGateway,
  createRoleClient,
  isPrivateIp,
  type RoleConfig,
  type UsageRecord,
  UsageMeter,
} from "./index.ts";
import { defineProvider } from "@mosaic/sdk";
import { type FakeOpenAi, startFakeOpenAi } from "./testing/fake-openai.ts";

let fake: FakeOpenAi;
const registry = new ProviderRegistry();
const runtime: AiRuntime = {
  providers: registry,
  guardedFetch: (input, init) => fetch(input, init),
  timeoutMs: 10_000,
};

beforeAll(() => {
  fake = startFakeOpenAi();
});
afterAll(async () => {
  await fake.stop();
});
beforeEach(() => {
  fake.requests.length = 0;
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

describe("endpoint guard", () => {
  test("recognises private and special addresses in both IP families", () => {
    for (const ip of [
      "10.0.0.1",
      "127.0.0.1",
      "169.254.169.254",
      "192.168.1.1",
      "::1",
      "fe80::1",
      "::ffff:10.0.0.1",
      "fc00::1",
    ]) {
      expect(isPrivateIp(ip)).toBe(true);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"])
      expect(isPrivateIp(ip)).toBe(false);
    expect(isPrivateIp("not-an-ip")).toBe(true);
  });

  test("refuses http, credentials in the url and a private host", async () => {
    const guard = createEndpointGuard({ allowPrivate: false, allowHttp: false });
    expect(await guard.checkEndpoint("http://api.example.com/v1")).toMatchObject({ ok: false });
    expect(await guard.checkEndpoint("https://user:pw@api.example.com/v1")).toMatchObject({
      ok: false,
    });
    expect(await guard.checkEndpoint("https://127.0.0.1/v1")).toMatchObject({ ok: false });
    expect(await guard.checkEndpoint("nonsense")).toMatchObject({ ok: false });
  });

  test("development mode allows a local http endpoint and normalises the path", async () => {
    const guard = createEndpointGuard({ allowPrivate: true, allowHttp: true });
    expect(await guard.checkEndpoint("http://localhost:11434/v1/")).toEqual({
      ok: true,
      url: "http://localhost:11434/v1",
    });
  });

  test("a guarded fetch to a private address fails before any connection", async () => {
    const guard = createEndpointGuard({ allowPrivate: false, allowHttp: false });
    await expect(guard.guardedFetch("http://127.0.0.1:9/x")).rejects.toThrow(/rejected/);
  });

  test("a redirect is an error unless the caller follows it itself", async () => {
    const guard = createEndpointGuard({ allowPrivate: true, allowHttp: true });
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch: () => new Response(null, { status: 302, headers: { location: "/elsewhere" } }),
    });
    try {
      const url = `http://127.0.0.1:${server.port}/x`;
      await expect(guard.guardedFetch(url)).rejects.toThrow();
      expect((await guard.guardedFetch(url, { redirect: "manual" })).status).toBe(302);
    } finally {
      await server.stop(true);
    }
  });

  test("a refused address is told apart by the error name", async () => {
    const guard = createEndpointGuard({ allowPrivate: false, allowHttp: false });
    const error = await guard.guardedFetch("http://127.0.0.1:9/x").catch((e: unknown) => e);
    expect(error).toMatchObject({ name: "EndpointRejectedError" });
  });
});

describe("costOf", () => {
  const usage = { prompt_tokens: 1_000_000, completion_tokens: 1_000_000, total_tokens: 2_000_000 };

  test("calculates from prices, cached input is cheaper", () => {
    const cached = { ...usage, prompt_tokens_details: { cached_tokens: 500_000 } };
    expect(costOf(cached, { inputPerM: 1, cachedPerM: 0.1, outputPerM: 2 })?.usd).toBeCloseTo(
      0.5 + 0.05 + 2,
    );
  });

  test("a price reported by the provider beats the calculation", () => {
    expect(
      costOf({ ...usage, cost: 0.42 }, { inputPerM: 1, cachedPerM: null, outputPerM: 2 }),
    ).toEqual({ usd: 0.42, rub: null });
    expect(
      costOf({ ...usage, cost_usd: 0.07 }, { inputPerM: 1, cachedPerM: null, outputPerM: 2 }),
    ).toEqual({ usd: 0.07, rub: null });
  });

  test("a bare cost is in the currency of the kind", () => {
    const none = { inputPerM: null, cachedPerM: null, outputPerM: null };
    expect(costOf({ ...usage, cost: 12 }, none, "RUB")).toEqual({ usd: null, rub: 12 });
  });

  test("cost_rub is roubles whatever the kind, and the cost repeated beside it is not dollars", () => {
    const none = { inputPerM: null, cachedPerM: null, outputPerM: null };
    expect(costOf({ ...usage, cost: 7.5, cost_rub: 7.5 }, none)).toEqual({ usd: null, rub: 7.5 });
    expect(costOf({ ...usage, cost_rub: 90, cost_usd: 1 }, none, "RUB")).toEqual({
      usd: 1,
      rub: 90,
    });
  });

  test("prices in roubles give roubles", () => {
    const prices = { inputPerM: 100, cachedPerM: null, outputPerM: 400, currency: "RUB" as const };
    expect(costOf(usage, prices)).toEqual({ usd: null, rub: 500 });
  });

  test("an unknown price is null, never zero", () => {
    expect(costOf(usage, { inputPerM: null, cachedPerM: null, outputPerM: null })).toBeNull();
  });
});

const sink = (): {
  records: UsageRecord[];
  sink: { record(entry: UsageRecord): Promise<void> };
} => {
  const records: UsageRecord[] = [];
  return { records, sink: { record: async (entry) => void records.push(entry) } };
};

describe("UsageMeter", () => {
  test("sums calls, stores each one and converts to roubles at the current rate", async () => {
    const { records, sink: store } = sink();
    const meter = new UsageMeter(store, { rubPerUsd: () => 100 });
    const role = createRoleClient(config(), runtime);
    await meter.add(role, {
      prompt_tokens: 1_000_000,
      completion_tokens: 0,
      total_tokens: 1_000_000,
    });
    await meter.add(role, { prompt_tokens: 0, completion_tokens: 500_000, total_tokens: 500_000 });
    expect(meter.totals.promptTokens).toBe(1_000_000);
    expect(meter.totals.costUsd).toBeCloseTo(2);
    expect(records).toHaveLength(2);
    expect(records[0]?.costRub).toBeCloseTo(100);
  });

  test("a call without usage makes the total price unknown", async () => {
    const { sink: store } = sink();
    const meter = new UsageMeter(store, { rubPerUsd: () => null });
    await meter.add(createRoleClient(config(), runtime), undefined);
    expect(meter.totals.costUsd).toBeNull();
  });

  test("a rouble provider bills in roubles and the dollar price is derived at the rate", async () => {
    const { records, sink: store } = sink();
    const meter = new UsageMeter(store, { rubPerUsd: () => 90 });
    const role = createRoleClient(
      config({ kind: "gptunnel", prices: { inputPerM: null, cachedPerM: null, outputPerM: null } }),
      runtime,
    );
    const usage = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15, total_cost: 1.25 };
    await meter.add(role, usage);
    expect(meter.totals.billed).toEqual({ RUB: 1.25 });
    expect(records[0]).toMatchObject({
      billed: 1.25,
      billedUnit: "RUB",
      costRub: 1.25,
    });
    expect(records[0]?.costUsd).toBeCloseTo(1.25 / 90);
  });

  test("roubles of a generic connection are not multiplied by the rate", async () => {
    const { records, sink: store } = sink();
    const meter = new UsageMeter(store, { rubPerUsd: () => 100 });
    const counts = { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 };
    const usage = { ...counts, cost: 2, cost_rub: 2 };
    await meter.add(createRoleClient(config(), runtime), usage);
    expect(records[0]?.costRub).toBe(2);
    expect(records[0]?.costUsd).toBeCloseTo(0.02);
    expect(meter.totals.costRub).toBe(2);
  });

  test("without a rate the roubles stay known and the dollars do not", async () => {
    const { records, sink: store } = sink();
    const meter = new UsageMeter(store, { rubPerUsd: () => null });
    const usage = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2, cost_rub: 3 };
    await meter.add(createRoleClient(config(), runtime), usage);
    expect(records[0]).toMatchObject({ costRub: 3, costUsd: null });
    expect(meter.totals).toMatchObject({ costRub: 3, costUsd: null });
  });
});

describe("gateway against an OpenAI-compatible server", () => {
  test("streams text and reports usage", async () => {
    fake.script({
      text: "Hello there, owner",
      usage: { prompt_tokens: 7, completion_tokens: 3, total_tokens: 10 },
    });
    const gateway = createModelGateway(createRoleClient(config(), runtime));
    const seen: string[] = [];
    const message = await gateway.complete(
      { messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
      {
        onText: (text) => seen.push(text),
      },
    );
    expect(message.content).toBe("Hello there, owner");
    expect(message.usage?.prompt_tokens).toBe(7);
    expect(seen.length).toBeGreaterThan(1);
    expect(fake.requests[0]?.headers["authorization"]).toBe("Bearer sk-test");
  });

  test("assembles tool calls from fragments and keeps reasoning", async () => {
    fake.script({
      reasoning: "thinking...",
      toolCalls: [{ name: "ping.echo", args: { text: "x" } }],
    });
    const gateway = createModelGateway(createRoleClient(config(), runtime));
    const message = await gateway.complete(
      { messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
    );
    expect(message.toolCalls).toEqual([
      {
        id: "call_0",
        type: "function",
        function: { name: "ping.echo", arguments: '{"text":"x"}' },
      },
    ]);
    expect(message.reasoning).toBe("thinking...");
  });

  test("what a provider signs a tool call with returns to its own model and to nobody else", async () => {
    const extra = { google: { thought_signature: "c2lnbmVk" } };
    fake.script({ toolCalls: [{ name: "find", args: {}, extraContent: extra }] });
    const own = createModelGateway(createRoleClient(config(), runtime));
    const signal = new AbortController().signal;
    const answer = await own.complete({ messages: [{ role: "user", content: "go" }] }, signal);
    // the call itself stays clean: what was signed travels as the state of the turn
    expect(JSON.stringify(answer.toolCalls)).not.toContain("c2lnbmVk");
    expect(answer.state?.providerId).toBe("p1");

    const messages = [
      { role: "user" as const, content: "go" },
      {
        role: "assistant" as const,
        content: null,
        tool_calls: answer.toolCalls,
        ...(answer.state && { provider_state: answer.state }),
      },
      { role: "tool" as const, tool_call_id: "call_0", content: "{}" },
    ];
    const sent = async (overrides: Partial<RoleConfig>): Promise<string> => {
      fake.requests.length = 0;
      fake.script({ text: "ok" });
      await createModelGateway(createRoleClient(config(overrides), runtime)).complete(
        { messages },
        signal,
      );
      return JSON.stringify(fake.requests[0]?.body);
    };
    // a retry sends the same history again
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const body = await sent({});
      expect(body).toContain('"extra_content":{"google":{"thought_signature":"c2lnbmVk"}}');
      expect(body).not.toContain("provider_state");
    }
    expect(await sent({ model: "another-model" })).not.toContain("thought_signature");
    expect(await sent({ providerId: "p2" })).not.toContain("thought_signature");
  });

  test("provider flags reach the request: GPTunnel key without Bearer and the wallet flag", async () => {
    fake.script({ text: "ok" });
    const role = createRoleClient(
      config({ kind: "gptunnel", options: { useWalletBalance: true } }),
      runtime,
    );
    await createModelGateway(role).complete(
      { messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
    );
    const request = fake.requests[0];
    expect(request?.headers["authorization"]).toBe("sk-test");
    expect(request?.body).toMatchObject({ useWalletBalance: true });
  });

  test("an explicit reasoning switch becomes the provider's own parameter", async () => {
    fake.script({ text: "ok" });
    const role = createRoleClient(config({ kind: "deepseek", thinking: "off" }), runtime);
    await createModelGateway(role).complete(
      { messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
    );
    expect(fake.requests[0]?.body).toMatchObject({ thinking: { type: "disabled" } });
  });

  test("a chosen effort goes as reasoning_effort, and a switch-only provider just turns on", async () => {
    fake.script({ text: "ok" }, { text: "ok" });
    const effort = createRoleClient(config({ kind: "custom", thinking: "high" }), runtime);
    await createModelGateway(effort).complete(
      { messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
    );
    expect(fake.requests[0]?.body).toMatchObject({ reasoning_effort: "high" });
    const deepSeek = createRoleClient(config({ kind: "deepseek", thinking: "low" }), runtime);
    await createModelGateway(deepSeek).complete(
      { messages: [{ role: "user", content: "hi" }] },
      new AbortController().signal,
    );
    expect(fake.requests[1]?.body).toMatchObject({ thinking: { type: "enabled" } });
  });

  test.each([
    [401, AiErrors.AI_PROVIDER_AUTH],
    [402, AiErrors.AI_PROVIDER_QUOTA],
    [404, AiErrors.AI_MODEL_NOT_FOUND],
    [400, AiErrors.AI_PROVIDER_REJECTED],
  ])("a %i from the provider becomes its own code", async (status, code) => {
    fake.script({ status });
    const gateway = createModelGateway(createRoleClient(config(), runtime));
    const failure = await gateway
      .complete({ messages: [{ role: "user", content: "hi" }] }, new AbortController().signal)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AppError);
    expect(failure).toMatchObject({ code });
  });

  test("the error detail is passed through the redactor and holds no key", async () => {
    fake.script({ status: 401 });
    const gateway = createModelGateway(createRoleClient(config(), runtime), (text) =>
      text.replaceAll("scripted", "[hidden]"),
    );
    const failure = await gateway
      .complete({ messages: [{ role: "user", content: "hi" }] }, new AbortController().signal)
      .catch((error: unknown) => error);
    expect(failure).toMatchObject({ detail: expect.stringContaining("[hidden]") });
    expect(failure instanceof AppError ? String(failure.detail) : "").not.toContain("sk-test");
  });

  test("stopping the run aborts the stream without turning it into a provider error", async () => {
    fake.script({ text: "a long answer that never finishes in time", chunkDelayMs: 40 });
    const controller = new AbortController();
    const gateway = createModelGateway(createRoleClient(config(), runtime));
    const pending = gateway.complete(
      { messages: [{ role: "user", content: "hi" }] },
      controller.signal,
      {
        onText: () => controller.abort(),
      },
    );
    const failure = await pending.catch((error: unknown) => error);
    expect(failure).not.toBeInstanceOf(AppError);
    expect(controller.signal.aborted).toBe(true);
  });
});

describe("capability overrides", () => {
  test("detection stands when the owner set nothing", () => {
    const role = createRoleClient(
      config({ detected: { vision: true, search: false, pdf: false, audio: false } }),
      runtime,
    );
    expect(role.capabilities).toEqual({ vision: true, search: false, pdf: false, audio: false });
  });

  test("a switch by hand wins in both directions", () => {
    const role = createRoleClient(
      config({
        detected: { vision: false, search: true, pdf: false, audio: false },
        overrides: { vision: true, search: false },
      }),
      runtime,
    );
    expect(role.capabilities).toMatchObject({ vision: true, search: false });
  });

  test("a flag left unset keeps following detection when others are overridden", () => {
    expect(
      effectiveCapabilities(
        { vision: false, search: true, pdf: true, audio: false },
        { vision: true },
      ),
    ).toEqual({
      vision: true,
      search: true,
      pdf: true,
      audio: false,
    });
  });

  test("stored overrides that are garbage are treated as none", () => {
    expect(CapabilityOverridesSchema.parse({ vision: "yes", bogus: 1 })).toEqual({});
  });
});

describe("providers contributed by modules", () => {
  const credits = defineProvider({
    id: "acme",
    label: "Acme AI",
    baseUrl: "https://acme.test/v1",
    editableUrl: false,
    reportsCost: true,
    billing: {
      unit: "credits",
      label: "cr.",
      read: (usage) => ("credits" in usage && typeof usage.credits === "number" ? 3 : null),
    },
  });

  test("a module provider appears, works through the same gateway and goes away with its module", () => {
    const fresh = new ProviderRegistry();
    const remove = fresh.register(credits, "acme");
    expect(fresh.kinds().find((kind) => kind.kind === "acme")).toMatchObject({
      label: "Acme AI",
      source: "acme",
    });
    expect(fresh.adapterFor("acme").billing?.unit).toBe("credits");
    remove();
    expect(fresh.has("acme")).toBe(false);
  });

  test("a provider that is not named after its module is refused, and core kinds cannot be replaced", () => {
    const fresh = new ProviderRegistry();
    expect(() => fresh.register(credits, "other")).toThrow(/named after its module/);
    const impostor = defineProvider({
      id: "openai",
      label: "Fake",
      baseUrl: "https://x.test",
      editableUrl: false,
    });
    expect(() => fresh.register(impostor, "openai")).toThrow(/core provider/);
  });

  test("two modules cannot take the same kind", () => {
    const fresh = new ProviderRegistry();
    fresh.register(credits, "acme");
    expect(() => fresh.register(credits, "acme")).toThrow(/already registered/);
  });

  test("a connection whose module is gone is a typed error, not a crash", () => {
    const fresh = new ProviderRegistry();
    expect(() => fresh.adapterFor("acme")).toThrow(
      expect.objectContaining({ code: AiErrors.AI_PROVIDER_KIND_UNAVAILABLE }),
    );
  });

  test("billing in a module's own unit is summed and stored", async () => {
    const remove = registry.register(credits, "acme");
    try {
      const records: UsageRecord[] = [];
      const meter = new UsageMeter(
        { record: async (entry) => void records.push(entry) },
        { rubPerUsd: () => null },
      );
      const role = createRoleClient(config({ kind: "acme" }), runtime);
      const usage = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2, credits: 7 };
      await meter.add(role, usage);
      expect(meter.totals.billed).toEqual({ credits: 3 });
      expect(records[0]).toMatchObject({ billed: 3, billedUnit: "credits" });
    } finally {
      remove();
    }
  });
});

const feed =
  (body: unknown, status = 200): ((url: string) => Promise<Response>) =>
  async () =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/javascript" },
    });

describe("exchange rates", () => {
  test("reads roubles per dollar from the central bank feed, with the nominal", async () => {
    expect(
      await fetchRubPerUsd({ fetch: feed({ Valute: { USD: { Value: 92.5, Nominal: 1 } } }) }),
    ).toBe(92.5);
    expect(
      await fetchRubPerUsd({ fetch: feed({ Valute: { USD: { Value: 925, Nominal: 10 } } }) }),
    ).toBe(92.5);
  });

  test("a rate outside any sane range, a missing USD and an HTTP error are all refused", async () => {
    await expect(
      fetchRubPerUsd({ fetch: feed({ Valute: { USD: { Value: 0.5, Nominal: 1 } } }) }),
    ).rejects.toThrow(/out of range/);
    await expect(fetchRubPerUsd({ fetch: feed({ Valute: {} }) })).rejects.toThrow(/no USD/);
    await expect(fetchRubPerUsd({ fetch: feed({}, 503) })).rejects.toThrow(/HTTP 503/);
  });

  test("a feed that is not JSON is a typed failure, not a crash", async () => {
    await expect(
      fetchRubPerUsd({ fetch: async () => new Response("<html>", { status: 200 }) }),
    ).rejects.toThrow(/not JSON/);
  });

  test("the total in roubles is summed per request and unknown when any call has no price", async () => {
    const meter = new UsageMeter({ record: async () => undefined }, { rubPerUsd: () => 100 });
    const priced = createRoleClient(
      config({ prices: { inputPerM: 1_000_000, cachedPerM: null, outputPerM: 0 } }),
      runtime,
    );
    await meter.add(priced, { prompt_tokens: 1, completion_tokens: 0, total_tokens: 1 });
    expect(meter.totals.costRub).toBeCloseTo(100);
    const unpriced = createRoleClient(
      config({ prices: { inputPerM: null, cachedPerM: null, outputPerM: null } }),
      runtime,
    );
    await meter.add(unpriced, { prompt_tokens: 1, completion_tokens: 0, total_tokens: 1 });
    expect(meter.totals.costRub).toBeNull();
  });
});

describe("adapters", () => {
  test("OpenRouter reads capabilities from its model list", async () => {
    fake.route("/models", {
      data: [
        {
          id: "a/vision",
          architecture: { input_modalities: ["text", "image"] },
          supported_parameters: ["tools", "reasoning"],
          context_length: 128_000,
        },
      ],
    });
    const role = createRoleClient(config({ kind: "openrouter" }), runtime);
    const models = await role.adapter.listModels(role.connection);
    expect(models).toEqual([
      {
        id: "a/vision",
        vision: true,
        search: false,
        pdf: true,
        audio: false,
        stt: false,
        tools: true,
        reasoning: true,
        contextTokens: 128_000,
      },
    ]);
  });

  test("DeepSeek prices come from the catalogue with a peak flag", () => {
    const role = createRoleClient(config({ kind: "deepseek", model: "deepseek-flash" }), runtime);
    const peak = role.pricesAt(new Date("2026-12-02T07:00:00Z"));
    const night = role.pricesAt(new Date("2026-12-02T20:00:00Z"));
    expect(peak.peak).toBe(true);
    expect(night.peak).toBe(false);
    expect(peak.outputPerM).toBeCloseTo((night.outputPerM ?? 0) * 2);
  });
});
