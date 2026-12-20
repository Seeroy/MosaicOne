import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "@mosaic/core";
import {
  type AiRuntime,
  buildChain,
  createChainGateway,
  createLimiter,
  createMemoryLimiter,
  effectiveLimits,
  effectiveTraits,
  ProviderRegistry,
  type RoleConfig,
  UsageMeter,
} from "./index.ts";
import { type FakeOpenAi, startFakeOpenAi } from "./testing/fake-openai.ts";

let fake: FakeOpenAi;
const runtime: AiRuntime = {
  providers: new ProviderRegistry(),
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

const config = (model: string, providerId = model): RoleConfig => ({
  providerId,
  kind: "custom",
  baseUrl: fake.url,
  apiKey: "sk-test",
  options: {},
  model,
  detected: { vision: false, search: false, pdf: false, audio: false },
  overrides: {},
  thinking: null,
  prices: { inputPerM: 1, cachedPerM: null, outputPerM: 2 },
});

const ask = { messages: [{ role: "user" as const, content: "hi" }] };
const modelsAsked = (): unknown[] =>
  fake.requests.map((request) =>
    typeof request.body === "object" && request.body !== null && "model" in request.body
      ? request.body.model
      : null,
  );

describe("a chain of models", () => {
  test("the spare answers when the first model is gone, and the next step stays with it", async () => {
    const failovers: string[] = [];
    const gateway = createChainGateway(
      buildChain([config("first"), config("second")], runtime),
      undefined,
      ({ failed, next, error }) => {
        failovers.push(`${failed.model}>${next.model}:${error.code}`);
      },
    );
    fake.script({ status: 404 }, { text: "from the spare" }, { text: "again" });
    const answer = await gateway.complete(ask, new AbortController().signal);
    expect(answer.content).toBe("from the spare");
    expect(gateway.role.model).toBe("second");
    await gateway.complete(ask, new AbortController().signal);
    expect(modelsAsked()).toEqual(["first", "second", "second"]);
    expect(failovers).toEqual(["first>second:AI_MODEL_NOT_FOUND"]);
  });

  test("when every model fails, the error of the chosen one is thrown", async () => {
    const gateway = createChainGateway(buildChain([config("first"), config("second")], runtime));
    fake.script({ status: 401 }, { status: 404 });
    await expect(gateway.complete(ask, new AbortController().signal)).rejects.toMatchObject({
      code: "AI_PROVIDER_AUTH",
    });
  });

  test("a stop of the owner does not move on to the spare", async () => {
    const gateway = createChainGateway(buildChain([config("first"), config("second")], runtime));
    const controller = new AbortController();
    controller.abort();
    await expect(gateway.complete(ask, controller.signal)).rejects.toThrow();
    expect(modelsAsked()).not.toContain("second");
  });

  test("the same model listed twice is asked once", () => {
    expect(buildChain([config("a"), config("a")], runtime)).toHaveLength(1);
  });
});

describe("limits of a provider", () => {
  test("the owner's numbers win over those of the provider kind", () => {
    expect(effectiveLimits({ requestsPerMinute: 120, concurrency: 2 }, undefined)).toEqual({
      requestsPerMinute: 120,
      maxConcurrent: 2,
    });
    expect(effectiveLimits({ requestsPerMinute: 120 }, { requestsPerMinute: 10 })).toMatchObject({
      requestsPerMinute: 10,
    });
  });

  test("no more requests at once than allowed", async () => {
    const limiter = createMemoryLimiter();
    const limits = { requestsPerMinute: null, maxConcurrent: 2 };
    let running = 0;
    let most = 0;
    await Promise.all(
      Array.from({ length: 5 }, () =>
        limiter.run("p", limits, undefined, async () => {
          running += 1;
          most = Math.max(most, running);
          await Bun.sleep(20);
          running -= 1;
        }),
      ),
    );
    expect(most).toBe(2);
  });

  test("a full minute window refuses a request that would wait too long", async () => {
    const limiter = createMemoryLimiter({ maxWaitMs: 100 });
    const limits = { requestsPerMinute: 1, maxConcurrent: null };
    await limiter.run("p", limits, undefined, async () => "ok");
    const second = limiter.run("p", limits, undefined, async () => "no");
    await expect(second).rejects.toBeInstanceOf(AppError);
    // another connection has its own window
    expect(await limiter.run("q", limits, undefined, async () => "ok")).toBe("ok");
  });

  test("a stop ends the waiting", async () => {
    const limiter = createLimiter(async () => ({ waitMs: 5000 }));
    const controller = new AbortController();
    setTimeout(() => controller.abort(new Error("stop")), 20);
    await expect(
      limiter.run(
        "p",
        { requestsPerMinute: 1, maxConcurrent: null },
        controller.signal,
        async () => 1,
      ),
    ).rejects.toThrow("stop");
  });
});

describe("traits of a model", () => {
  test("the owner's value wins, a model nobody described takes tools", () => {
    expect(effectiveTraits({})).toEqual({ tools: true, reasoning: null, contextTokens: null });
    expect(
      effectiveTraits(
        { tools: true, contextTokens: 8000 },
        { tools: false, contextTokens: 64_000 },
      ),
    ).toMatchObject({ tools: false, contextTokens: 64_000 });
  });
});

describe("one price under an answer", () => {
  test("a meter of another role adds into the same totals and writes its own rows", async () => {
    const rows: string[] = [];
    const sink = (role: string) => ({
      record: async (): Promise<void> => {
        rows.push(role);
      },
    });
    const meter = new UsageMeter(sink("chat"), { rubPerUsd: () => 100 });
    const role = { providerId: "p", model: "m", billing: undefined, pricesAt: () => PRICES };
    const usage = { prompt_tokens: 1_000_000, completion_tokens: 0, total_tokens: 1_000_000 };
    await meter.add(role, usage);
    await meter.forSink(sink("vision")).add(role, usage);
    await meter.forSink(sink("search")).addFlat(role, "m:web-search", 0.5);
    expect(rows).toEqual(["chat", "vision", "search"]);
    expect(meter.totals).toMatchObject({ promptTokens: 2_000_000, costUsd: 2.5, costRub: 250 });
  });
});

const PRICES = { inputPerM: 1, cachedPerM: null, outputPerM: 2 };
