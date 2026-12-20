import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createModelGateway, createRoleClient, ProviderRegistry, UsageMeter } from "@mosaic/ai";
import { type FakeMessages, startFakeMessages } from "@mosaic/ai/testing/messages";
import { runLoop } from "./loop.ts";
import {
  type FakeTool,
  fakeToolHost,
  MemoryAudit,
  MemoryEvents,
  memoryUsageSink,
  MemoryToolCalls,
} from "./testing/memory.ts";

let fake: FakeMessages;
beforeAll(() => {
  fake = startFakeMessages();
});
afterAll(async () => {
  await fake.stop();
});

const echo: FakeTool = {
  name: "ping.echo",
  label: { ru: "ping.echo", en: "ping.echo" },
  description: "Echo",
  kind: "read",
  reversible: false,
  inputSchema: { type: "object", properties: { text: { type: "string" } } },
  run: (input) => ({ echoed: input }),
};

const use = (id: string, text: string) => ({ id, name: "ping__echo", input: { text } });

const claude = () =>
  createModelGateway(
    createRoleClient(
      {
        providerId: "p-claude",
        kind: "anthropic",
        baseUrl: fake.url,
        apiKey: "sk-ant-test",
        options: {},
        model: "claude-sonnet-5-5",
        detected: { vision: true, search: false, pdf: true, audio: false },
        overrides: {},
        thinking: "medium",
        prices: { inputPerM: null, cachedPerM: null, outputPerM: null },
      },
      {
        providers: new ProviderRegistry(),
        guardedFetch: (input, init) => fetch(input, init),
        timeoutMs: 10_000,
      },
    ),
  );

describe("the loop over the Messages API", () => {
  test("a refused call fails the run and still reaches the usage log", async () => {
    fake.script({ stopReason: "refusal", usage: { input_tokens: 40, output_tokens: 3 } });
    const usage = memoryUsageSink();
    const run = runLoop({
      runId: "r2",
      gateway: claude(),
      tools: fakeToolHost([echo]),
      toolCalls: new MemoryToolCalls(),
      sink: new MemoryEvents(),
      audit: new MemoryAudit(),
      meter: new UsageMeter(usage, { rubPerUsd: () => 100 }),
      context: { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" },
      messages: [{ role: "user", content: "hi" }],
      signal: new AbortController().signal,
    });
    await expect(run).rejects.toMatchObject({ code: "AI_PROVIDER_REFUSED" });
    expect(usage.records).toMatchObject([{ promptTokens: 40, completionTokens: 3 }]);
  });

  test("runs rounds of parallel calls, hands thinking back and closes the tools at the step limit", async () => {
    fake.script(
      {
        thinking: { text: "two lookups", signature: "sig-1" },
        toolUses: [use("toolu_1", "a"), use("toolu_2", "b")],
      },
      { thinking: { text: "one more", signature: "sig-2" }, toolUses: [use("toolu_3", "c")] },
      { text: "Done" },
    );
    const gateway = claude();
    const tools = fakeToolHost([echo]);
    const sink = new MemoryEvents();
    const result = await runLoop({
      runId: "r1",
      gateway,
      tools,
      toolCalls: new MemoryToolCalls(),
      sink,
      audit: new MemoryAudit(),
      meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => 100 }),
      context: { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" },
      messages: [
        { role: "system", content: "Be brief" },
        { role: "user", content: "hi" },
      ],
      signal: new AbortController().signal,
      maxSteps: 2,
    });

    expect(result).toMatchObject({ status: "completed", reply: "Done", steps: 3 });
    expect(tools.ran).toEqual(["ping.echo", "ping.echo", "ping.echo"]);
    expect(JSON.stringify(sink)).not.toContain("two lookups");
    const last = fake.asked().at(-1);
    expect(last).toMatchObject({
      tools: [{ name: "ping__echo" }],
      tool_choice: { type: "none" },
      messages: [
        { role: "user" },
        {
          role: "assistant",
          content: [
            { type: "thinking", thinking: "two lookups", signature: "sig-1" },
            { type: "tool_use", id: "toolu_1" },
            { type: "tool_use", id: "toolu_2" },
          ],
        },
        {
          role: "user",
          content: [
            { type: "tool_result", tool_use_id: "toolu_1" },
            { type: "tool_result", tool_use_id: "toolu_2" },
          ],
        },
        {
          role: "assistant",
          content: [
            { type: "thinking", thinking: "one more", signature: "sig-2" },
            { type: "tool_use", id: "toolu_3" },
          ],
        },
        {
          role: "user",
          content: [
            { type: "tool_result", tool_use_id: "toolu_3" },
            { type: "text", text: expect.stringContaining("step limit") },
          ],
        },
      ],
    });
  });
});
