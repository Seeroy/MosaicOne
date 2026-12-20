import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "@mosaic/core";
import {
  AiErrors,
  type AiRuntime,
  buildChain,
  createChainGateway,
  EndpointRejectedError,
  ProviderRegistry,
  retryWaitOf,
  type RoleConfig,
  toAiError,
} from "./index.ts";
import { type FakeOpenAi, type ScriptedTurn, startFakeOpenAi } from "./testing/fake-openai.ts";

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
  fake.clearScript();
});

const config = (model: string, baseUrl = fake.url): RoleConfig => ({
  providerId: model,
  kind: "custom",
  baseUrl,
  apiKey: "sk-test",
  options: {},
  model,
  detected: { vision: false, search: false, pdf: false, audio: false },
  overrides: {},
  thinking: null,
  prices: { inputPerM: 1, cachedPerM: null, outputPerM: 2 },
});

const ask = { messages: [{ role: "user" as const, content: "hi" }], retriedByCaller: true };

async function failureOf(configs: RoleConfig[], with_: AiRuntime = runtime): Promise<AppError> {
  const gateway = createChainGateway(buildChain(configs, with_));
  try {
    await gateway.complete(ask, new AbortController().signal);
  } catch (error: unknown) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error("the model answered");
}

async function answeredWith(...turns: ScriptedTurn[]): Promise<AppError> {
  fake.script(...turns);
  return failureOf([config("only")]);
}

const refusing = (unresolved: boolean): AiRuntime => ({
  ...runtime,
  guardedFetch: async () => {
    throw new EndpointRejectedError("Endpoint rejected", unresolved);
  },
});

describe("which failures are sent again", () => {
  test.each([408, 429, 500, 502, 503, 529])("a %p passes", async (status) => {
    expect(retryWaitOf(await answeredWith({ status }), 5000)).toBe(5000);
  });

  test.each([400, 401, 402, 403, 404, 413, 422])("a %p does not", async (status) => {
    expect(retryWaitOf(await answeredWith({ status }), 5000)).toBeNull();
  });

  test("a rate limit that means no money left is the quota", async () => {
    const error = await answeredWith({ status: 429, body: { code: "insufficient_quota" } });
    expect(error.code).toBe(AiErrors.AI_PROVIDER_QUOTA);
    expect(retryWaitOf(error, 5000)).toBeNull();
  });

  test("a longer Retry-After is honoured, one past the cap ends the attempts", async () => {
    const longer = await answeredWith({ status: 429, headers: { "retry-after": "20" } });
    expect(retryWaitOf(longer, 5000)).toBe(20_000);
    const shorter = await answeredWith({ status: 503, headers: { "retry-after-ms": "100" } });
    expect(retryWaitOf(shorter, 5000)).toBe(5000);
    const hour = await answeredWith({ status: 429, headers: { "retry-after": "3600" } });
    expect(retryWaitOf(hour, 5000)).toBeNull();
  });

  test("a provider nobody answers at and a timeout pass", async () => {
    const dead = await failureOf([config("only", "http://localhost:1")]);
    expect(dead.code).toBe(AiErrors.AI_PROVIDER_UNAVAILABLE);
    expect(retryWaitOf(dead, 5000)).toBe(5000);
    expect(retryWaitOf(new AppError(AiErrors.AI_TIMEOUT), 5000)).toBe(5000);
  });

  test("an address the hub refuses stays refused, a name that did not resolve may resolve", async () => {
    expect(retryWaitOf(await failureOf([config("only")], refusing(false)), 5000)).toBeNull();
    expect(retryWaitOf(await failureOf([config("only")], refusing(true)), 5000)).toBe(5000);
  });

  test("a broken stream passes, errors of the settings do not", () => {
    expect(retryWaitOf(toAiError(new Error("socket closed")), 5000)).toBe(5000);
    for (const code of [AiErrors.AI_NOT_CONFIGURED, AiErrors.AI_DISABLED]) {
      expect(retryWaitOf(new AppError(code), 5000)).toBeNull();
    }
  });
});

test("the SDK does not retry a request the caller retries: one per model of the chain", async () => {
  fake.script({ status: 503 }, { status: 503 }, { text: "never asked for" });
  await failureOf([config("first"), config("spare")]);
  expect(fake.requests).toHaveLength(2);
});
