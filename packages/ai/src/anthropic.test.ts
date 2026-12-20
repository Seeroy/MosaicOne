import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { AppError } from "@mosaic/core";
import type { ThinkingLevel } from "@mosaic/sdk";
import type { ChatCompletionTool } from "openai/resources/chat/completions";
import {
  type AiRuntime,
  type ChatRequest,
  createEndpointGuard,
  createModelGateway,
  createRoleClient,
  ProviderRegistry,
  retryWaitOf,
  type RoleConfig,
  type StatefulMessage,
  UsageMeter,
  type UsageRecord,
} from "./index.ts";
import {
  type FakeMessages,
  type MessagesTurn,
  startFakeMessages,
} from "./testing/fake-messages.ts";
import { type FakeOpenAi, startFakeOpenAi } from "./testing/fake-openai.ts";

let fake: FakeMessages;
let other: FakeOpenAi;
const runtime: AiRuntime = {
  providers: new ProviderRegistry(),
  guardedFetch: (input, init) => fetch(input, init),
  timeoutMs: 10_000,
};

beforeAll(() => {
  fake = startFakeMessages();
  other = startFakeOpenAi();
});
afterAll(async () => {
  await fake.stop();
  await other.stop();
});
beforeEach(() => {
  fake.requests.length = 0;
  fake.clearScript();
  fake.models([]);
});

const config = (over: Partial<RoleConfig> = {}): RoleConfig => ({
  providerId: "p-claude",
  kind: "anthropic",
  baseUrl: fake.url,
  apiKey: "sk-ant-test",
  options: {},
  model: "claude-sonnet-5-5",
  detected: { vision: true, search: false, pdf: true, audio: false },
  overrides: {},
  thinking: null,
  prices: { inputPerM: null, cachedPerM: null, outputPerM: null },
  ...over,
});

const hello: ChatRequest = { messages: [{ role: "user", content: "hi" }], retriedByCaller: true };

const tool: ChatCompletionTool = {
  type: "function",
  function: {
    name: "ping__echo",
    description: "Echo",
    parameters: { type: "object", properties: { text: { type: "string" } } },
  },
};

const complete = (request: ChatRequest = hello, over: Partial<RoleConfig> = {}) =>
  createModelGateway(createRoleClient(config(over), runtime)).complete(
    request,
    new AbortController().signal,
  );

async function failureOf(turn: MessagesTurn): Promise<AppError> {
  fake.script(turn);
  try {
    await complete();
  } catch (error: unknown) {
    if (error instanceof AppError) return error;
    throw error;
  }
  throw new Error("the model answered");
}

describe("an answer over the Messages API", () => {
  test("text arrives as it is written, thinking is only announced", async () => {
    fake.script({
      thinking: { text: "secret reasoning", signature: "sig-1" },
      text: "Hello there, owner",
    });
    const texts: string[] = [];
    let thought = 0;
    const answer = await createModelGateway(createRoleClient(config(), runtime)).complete(
      hello,
      new AbortController().signal,
      { onText: (text) => texts.push(text), onThinking: () => (thought += 1) },
    );
    expect(answer.content).toBe("Hello there, owner");
    expect(answer.reasoning).toBeUndefined();
    expect(texts.length).toBeGreaterThan(1);
    expect(texts.at(-1)).toBe("Hello there, owner");
    expect(texts.join("")).not.toContain("secret");
    expect(thought).toBeGreaterThan(0);
  });

  test("the instructions go apart, a single question writes nothing to the cache", async () => {
    fake.script({ text: "ok" });
    await complete({
      messages: [
        { role: "system", content: "Be brief" },
        { role: "system", content: "Summary: none" },
        { role: "user", content: "hi" },
      ],
    });
    expect(fake.asked()[0]).toEqual({
      model: "claude-sonnet-5-5",
      max_tokens: 8192,
      stream: true,
      system: [
        { type: "text", text: "Be brief" },
        { type: "text", text: "Summary: none" },
      ],
      messages: [{ role: "user", content: [{ type: "text", text: "hi" }] }],
    });
  });

  test("with tools the instructions and the end of the conversation are marked for the cache", async () => {
    fake.script({ text: "ok" });
    await complete({
      messages: [
        { role: "system", content: "Be brief" },
        { role: "user", content: "hi" },
      ],
      tools: [tool],
    });
    expect(fake.asked()[0]).toMatchObject({
      tools: [{ name: "ping__echo", description: "Echo", input_schema: { type: "object" } }],
      tool_choice: { type: "auto" },
      system: [{ cache_control: { type: "ephemeral" } }],
      messages: [{ content: [{ text: "hi", cache_control: { type: "ephemeral" } }] }],
    });
  });

  test("tools of a closed step stay declared and cannot be called", async () => {
    fake.script({ text: "ok" });
    await complete({ ...hello, closedTools: [tool] });
    expect(fake.asked()[0]).toMatchObject({
      tools: [{ name: "ping__echo" }],
      tool_choice: { type: "none" },
    });
  });

  test("pictures and PDF files are sent as the API takes them", async () => {
    fake.script({ text: "ok" });
    await complete({
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "look" },
            { type: "image_url", image_url: { url: "data:image/png;base64,aGk=" } },
            {
              type: "file",
              file: { filename: "bill.pdf", file_data: "data:application/pdf;base64,cGRm" },
            },
          ],
        },
      ],
    });
    expect(fake.asked()[0]).toMatchObject({
      messages: [
        {
          content: [
            { type: "text", text: "look" },
            { type: "image", source: { type: "base64", media_type: "image/png", data: "aGk=" } },
            {
              type: "document",
              title: "bill.pdf",
              source: { type: "base64", media_type: "application/pdf", data: "cGRm" },
            },
          ],
        },
      ],
    });
  });

  test("parallel calls come out with their ids and arguments", async () => {
    fake.script({
      toolUses: [
        { id: "toolu_1", name: "ping__echo", input: { text: "one" } },
        { id: "toolu_2", name: "ping__echo", input: { text: "two" } },
      ],
    });
    const answer = await complete({ ...hello, tools: [tool] });
    expect(answer.toolCalls).toEqual([
      {
        id: "toolu_1",
        type: "function",
        function: { name: "ping__echo", arguments: '{"text":"one"}' },
      },
      {
        id: "toolu_2",
        type: "function",
        function: { name: "ping__echo", arguments: '{"text":"two"}' },
      },
    ]);
  });

  test("a call cut by the output limit cannot pass for a whole one", async () => {
    fake.script({
      toolUses: [{ id: "toolu_1", name: "ping__echo", input: '{"text":"on' }],
      stopReason: "max_tokens",
    });
    const answer = await complete({ ...hello, tools: [tool] });
    expect(() => JSON.parse(answer.toolCalls[0]?.function.arguments ?? "")).toThrow();
  });
});

async function turnWithThinking(): Promise<StatefulMessage[]> {
  fake.script({
    thinking: { text: "let me look", signature: "sig-1" },
    redacted: "opaque",
    text: "Looking",
    toolUses: [{ id: "toolu_1", name: "ping__echo", input: { text: "x" } }],
  });
  const answer = await complete({ ...hello, tools: [tool] });
  return [
    { role: "user", content: "hi" },
    {
      role: "assistant",
      content: answer.content,
      tool_calls: answer.toolCalls,
      ...(answer.state && { provider_state: answer.state }),
    },
    { role: "tool", tool_call_id: "toolu_1", content: "done" },
  ];
}

describe("thinking kept for the connection that made it", () => {
  test("goes back unchanged, signatures included", async () => {
    const messages = await turnWithThinking();
    fake.script({ text: "ok" });
    await complete({ messages, tools: [tool] });
    expect(fake.asked().at(-1)).toMatchObject({
      messages: [
        { role: "user" },
        {
          role: "assistant",
          content: [
            { type: "thinking", thinking: "let me look", signature: "sig-1" },
            { type: "redacted_thinking", data: "opaque" },
            { type: "text", text: "Looking" },
            { type: "tool_use", id: "toolu_1", name: "ping__echo", input: { text: "x" } },
          ],
        },
        {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: "toolu_1", content: "done" }],
        },
      ],
    });
  });

  test("never reaches another connection of the same kind", async () => {
    const messages = await turnWithThinking();
    fake.script({ text: "ok" });
    await complete({ messages, tools: [tool] }, { providerId: "p-second" });
    const sent = JSON.stringify(fake.asked().at(-1));
    expect(sent).not.toContain("sig-1");
    expect(sent).not.toContain("opaque");
    expect(sent).toContain('"tool_use"');
  });

  test("never reaches an OpenAI-compatible provider", async () => {
    const messages = await turnWithThinking();
    other.script({ text: "ok" });
    await complete(
      { messages, tools: [tool] },
      { providerId: "p-other", kind: "custom", baseUrl: other.url },
    );
    const sent = JSON.stringify(other.requests.at(-1)?.body);
    expect(sent).not.toContain("sig-1");
    expect(sent).not.toContain("provider_state");
    expect(sent).not.toContain("let me look");
  });

  test("a history made elsewhere is rebuilt, odd ids included", async () => {
    fake.script({ text: "ok" });
    await complete({
      messages: [
        { role: "user", content: "hi" },
        {
          role: "assistant",
          content: null,
          tool_calls: [
            { id: "fn.1:a", type: "function", function: { name: "ping__echo", arguments: "{bad" } },
          ],
        },
        { role: "tool", tool_call_id: "fn.1:a", content: "done" },
        { role: "system", content: "Stop now" },
      ],
      closedTools: [tool],
    });
    expect(fake.asked()[0]).toMatchObject({
      messages: [
        { role: "user" },
        { role: "assistant", content: [{ type: "tool_use", id: "fn_1_a", input: {} }] },
        {
          role: "user",
          content: [
            { type: "tool_result", tool_use_id: "fn_1_a" },
            { type: "text", text: "Stop now" },
          ],
        },
      ],
    });
  });
});

const types = (over: Record<string, boolean>) => ({
  supported: true,
  types: Object.fromEntries(
    Object.entries(over).map(([key, value]) => [key, { supported: value }]),
  ),
});

describe("the thinking setting", () => {
  const adaptiveOnly = {
    id: "claude-adaptive",
    max_tokens: 128_000,
    capabilities: {
      effort: { supported: true },
      thinking: types({ adaptive: true, disabled: false, between_tools: true, enabled: false }),
    },
  };
  const budgetOnly = {
    id: "claude-budget",
    max_tokens: 64_000,
    capabilities: {
      effort: { supported: false },
      thinking: types({ adaptive: false, disabled: true, enabled: true }),
    },
  };

  async function sent(model: string, thinking: ThinkingLevel | null): Promise<unknown> {
    fake.models([adaptiveOnly, budgetOnly]);
    fake.script({ text: "ok" });
    await complete(hello, { model, thinking });
    const {
      model: _model,
      messages: _messages,
      stream: _stream,
      ...rest
    } = fake.asked().at(-1) ?? {};
    return rest;
  }

  test.each([
    ["claude-adaptive", null, { max_tokens: 64_000 }],
    ["claude-adaptive", "off", { max_tokens: 64_000, thinking: { type: "between_tools" } }],
    [
      "claude-adaptive",
      "high",
      { max_tokens: 64_000, thinking: { type: "adaptive" }, output_config: { effort: "high" } },
    ],
    ["claude-budget", "off", { max_tokens: 64_000, thinking: { type: "disabled" } }],
    [
      "claude-budget",
      "low",
      { max_tokens: 64_000, thinking: { type: "enabled", budget_tokens: 2048 } },
    ],
    // a model nobody described
    ["claude-unlisted", "off", { max_tokens: 8192, thinking: { type: "disabled" } }],
  ] as const)("%s at %p", async (model, level, expected) => {
    expect(await sent(model, level)).toEqual(expected);
  });
});

async function metered(over: Partial<RoleConfig>, usage: Record<string, unknown>) {
  const records: UsageRecord[] = [];
  const meter = new UsageMeter(
    { record: async (entry) => void records.push(entry) },
    { rubPerUsd: () => 100 },
  );
  fake.script({ text: "ok", usage });
  const role = createRoleClient(config(over), runtime);
  const answer = await createModelGateway(role).complete(hello, new AbortController().signal);
  await meter.add(role, answer.usage);
  return records[0];
}

describe("usage and cost", () => {
  const counts = {
    input_tokens: 100,
    cache_creation_input_tokens: 1000,
    cache_read_input_tokens: 10_000,
    output_tokens: 500,
    output_tokens_details: { thinking_tokens: 200 },
  };

  test("cached parts count within the prompt and have prices of their own", async () => {
    const record = await metered({}, counts);
    expect(record).toMatchObject({
      promptTokens: 11_100,
      cachedTokens: 10_000,
      completionTokens: 500,
      reasoningTokens: 200,
    });
    expect(record?.costUsd).toBeCloseTo(0.0087, 8);
  });

  test("a dated snapshot takes the price of its model, a long prompt the higher tier", async () => {
    const record = await metered(
      { model: "claude-haiku-5-5-20260101" },
      { input_tokens: 200_000, output_tokens: 100 },
    );
    expect(record?.costUsd).toBeCloseTo(0.10025, 8);
  });

  test("an unlisted model has an unknown price, never a borrowed one", async () => {
    const record = await metered({ model: "claude-sonnet-5-5-mini" }, counts);
    expect(record?.costUsd).toBeNull();
  });

  test.each([
    ["refusal", "AI_PROVIDER_REFUSED"],
    ["model_context_window_exceeded", "AI_CONTEXT_TOO_LONG"],
  ])("a call ending in %s is recorded with its cost before it fails", async (stopReason, code) => {
    const records: UsageRecord[] = [];
    const meter = new UsageMeter(
      { record: async (entry) => void records.push(entry) },
      { rubPerUsd: () => 100 },
    );
    fake.script({ stopReason, usage: counts });
    const failure = await complete({ ...hello, meter }).catch((error: unknown) => error);
    expect(failure).toMatchObject({ code });
    expect(records).toMatchObject([{ promptTokens: 11_100, completionTokens: 500 }]);
    expect(records[0]?.costUsd).toBeCloseTo(0.0087, 8);
  });

  test("a compatible endpoint is priced by what the owner typed", async () => {
    const record = await metered(
      { kind: "anthropic-compatible", prices: { inputPerM: 1, cachedPerM: null, outputPerM: 2 } },
      counts,
    );
    expect(record?.costUsd).toBeCloseTo(0.01235, 8);
  });
});

describe("failures", () => {
  test.each([
    [{ status: 401, type: "authentication_error" }, "AI_PROVIDER_AUTH", null],
    [{ status: 403, type: "permission_error" }, "AI_PROVIDER_AUTH", null],
    [{ status: 402, type: "billing_error" }, "AI_PROVIDER_QUOTA", null],
    [
      { status: 400, type: "invalid_request_error", message: "Your credit balance is too low" },
      "AI_PROVIDER_QUOTA",
      null,
    ],
    [
      { status: 429, type: "rate_limit_error", errorCode: "enforced_spend_limit_reached" },
      "AI_PROVIDER_QUOTA",
      null,
    ],
    [
      { status: 429, type: "rate_limit_error", headers: { "retry-after": "7" } },
      "AI_PROVIDER_RATE_LIMIT",
      7000,
    ],
    [{ status: 404, type: "not_found_error" }, "AI_MODEL_NOT_FOUND", null],
    [{ status: 400, type: "invalid_request_error" }, "AI_PROVIDER_REJECTED", null],
    [
      { status: 400, type: "invalid_request_error", message: "prompt is too long: 9 > 8" },
      "AI_CONTEXT_TOO_LONG",
      null,
    ],
    [{ status: 413, type: "request_too_large" }, "AI_CONTEXT_TOO_LONG", null],
    [{ status: 500, type: "api_error" }, "AI_PROVIDER_UNAVAILABLE", 5000],
    [{ status: 504, type: "timeout_error" }, "AI_PROVIDER_UNAVAILABLE", 5000],
    [{ status: 529, type: "overloaded_error" }, "AI_PROVIDER_UNAVAILABLE", 5000],
    [
      { error: { type: "overloaded_error", message: "Overloaded" } },
      "AI_PROVIDER_UNAVAILABLE",
      5000,
    ],
    [
      { error: { type: "invalid_request_error", message: "prompt is too long" } },
      "AI_CONTEXT_TOO_LONG",
      null,
    ],
    [{ text: "half", cut: true }, "AI_PROVIDER_UNAVAILABLE", 5000],
    [{ stopReason: "refusal" }, "AI_PROVIDER_REFUSED", null],
    [{ stopReason: "model_context_window_exceeded" }, "AI_CONTEXT_TOO_LONG", null],
  ] as const)("%j reads as %s", async (turn, code, wait) => {
    const failure = await failureOf(turn);
    expect(`${failure.code}`).toBe(code);
    expect(retryWaitOf(failure, 5000)).toBe(wait);
    // the caller repeats a request itself, the SDK must not
    expect(fake.asked()).toHaveLength(1);
  });

  test("an answer that reached the window keeps its words", async () => {
    fake.script({ text: "as far as", stopReason: "model_context_window_exceeded" });
    expect((await complete()).content).toBe("as far as");
  });

  test("without a caller that repeats, the SDK tries once more", async () => {
    fake.script({ status: 529, type: "overloaded_error" }, { text: "back" });
    expect((await complete({ messages: hello.messages })).content).toBe("back");
  });

  test("a stop ends the answer as an abort, not as a failure of the provider", async () => {
    fake.script({ text: "a very long answer that goes on", eventDelayMs: 20 });
    const controller = new AbortController();
    const texts: string[] = [];
    const asked = createModelGateway(createRoleClient(config(), runtime)).complete(
      hello,
      controller.signal,
      {
        onText: (text) => {
          texts.push(text);
          controller.abort();
        },
      },
    );
    const failure = await asked.catch((error: unknown) => error);
    expect(failure).not.toBeInstanceOf(AppError);
    expect(controller.signal.aborted).toBe(true);
    expect(texts).toHaveLength(1);
  });
});

const compatible = (over: Partial<RoleConfig> = {}) =>
  ({ kind: "anthropic-compatible", ...over }) satisfies Partial<RoleConfig>;

describe("the address and the key", () => {
  test("Anthropic gets the key as the SDK sends it", async () => {
    fake.script({ text: "ok" });
    await complete();
    const request = fake.requests.at(-1);
    expect(request?.path).toBe("/v1/messages");
    expect(request?.headers["authorization"]).toBe("Bearer sk-ant-test");
    expect(request?.headers["x-api-key"]).toBeUndefined();
  });

  test("a compatible endpoint gets x-api-key and the version it copied", async () => {
    fake.script({ text: "ok" });
    await complete(hello, compatible({ baseUrl: `${fake.url}/v1/` }));
    const request = fake.requests.at(-1);
    expect(request?.path).toBe("/v1/messages");
    expect(request?.headers["x-api-key"]).toBe("sk-ant-test");
    expect(request?.headers["authorization"]).toBeUndefined();
    expect(request?.headers["anthropic-version"]).toBe("2023-06-01");
  });

  test("or a Bearer token where the owner asked for it", async () => {
    fake.script({ text: "ok" });
    await complete(hello, compatible({ options: { bearer: true } }));
    const request = fake.requests.at(-1);
    expect(request?.headers["authorization"]).toBe("Bearer sk-ant-test");
    expect(request?.headers["x-api-key"]).toBeUndefined();
  });

  test("a private address is never reached", async () => {
    const guarded = {
      ...runtime,
      guardedFetch: createEndpointGuard({ allowPrivate: false, allowHttp: true }).guardedFetch,
    };
    const gateway = createModelGateway(createRoleClient(config(compatible()), guarded));
    const failure = await gateway
      .complete(hello, new AbortController().signal)
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(AppError);
    expect(fake.requests).toHaveLength(0);
  });
});

describe("the model list", () => {
  test("capabilities and the window come from the provider, the rest stays unknown", async () => {
    fake.models([
      {
        id: "claude-sonnet-5-5",
        max_input_tokens: 1_000_000,
        max_tokens: 128_000,
        capabilities: {
          image_input: { supported: true },
          pdf_input: { supported: true },
          thinking: { supported: true },
        },
      },
      { id: "bare-model" },
    ]);
    const role = createRoleClient(config(), runtime);
    expect(await role.adapter.listModels(role.connection)).toEqual([
      {
        id: "bare-model",
        vision: false,
        search: false,
        pdf: false,
        audio: false,
        stt: false,
        tools: null,
        reasoning: null,
        contextTokens: null,
      },
      {
        id: "claude-sonnet-5-5",
        vision: true,
        search: false,
        pdf: true,
        audio: false,
        stt: false,
        tools: true,
        reasoning: true,
        contextTokens: 1_000_000,
      },
    ]);
  });

  test("speech, pictures and voice are not offered", () => {
    const kinds = runtime.providers.kinds().filter((kind) => kind.kind.startsWith("anthropic"));
    expect(kinds.map((kind) => kind.unservedRoles)).toEqual([
      ["voice", "image", "tts"],
      ["voice", "image", "tts"],
    ]);
  });
});
