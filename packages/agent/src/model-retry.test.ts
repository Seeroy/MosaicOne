import { describe, expect, test } from "bun:test";
import { AiErrors, type RetryPolicy, UsageMeter } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import { type LoopParams } from "./loop/params.ts";
import { runLoop } from "./loop.ts";
import type { AgentEvent } from "./events.ts";
import {
  type FakeTool,
  fakeToolHost,
  MemoryEvents,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
  type ScriptedAnswer,
} from "./testing/memory.ts";

const stamp: FakeTool = {
  name: "ping.stamp",
  label: { ru: "ping.stamp", en: "ping.stamp" },
  description: "Stamp",
  kind: "write",
  reversible: true,
  inputSchema: { type: "object", properties: {} },
  run: () => ({ stamped: true }),
};
const stampCall = { toolCalls: [{ name: "ping__stamp", args: {} }] };
const down = (content?: string): ScriptedAnswer => ({
  ...(content !== undefined && { content }),
  fail: new AppError(AiErrors.AI_PROVIDER_UNAVAILABLE),
});

const QUICK: RetryPolicy = { delayMs: 1, maxRetries: 3 };

function setup(...answers: ScriptedAnswer[]) {
  const parts = {
    gateway: scriptedGateway(...answers),
    tools: fakeToolHost([stamp]),
    toolCalls: new MemoryToolCalls(),
    sink: new MemoryEvents(),
  };
  const run = (overrides: Partial<LoopParams> = {}) =>
    runLoop({
      ...parts,
      runId: "r1",
      meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => 100 }),
      context: { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" },
      messages: [{ role: "user", content: "hi" }],
      signal: new AbortController().signal,
      retry: QUICK,
      ...overrides,
    });
  return { ...parts, run };
}

describe("a model request that fails for a moment", () => {
  test("is sent again without running the earlier calls a second time", async () => {
    const s = setup(stampCall, down("Half an ans"), { content: "Done" });
    const result = await s.run();
    expect(result).toMatchObject({ status: "completed", reply: "Done", steps: 2 });
    expect(s.tools.ran).toEqual(["ping.stamp"]);
    expect(s.gateway.requests).toHaveLength(3);
    expect(s.gateway.requests[2]).toEqual(s.gateway.requests[1]);
    expect(s.gateway.requests[0]?.retriedByCaller).toBe(true);
  });

  test("takes back its half written text and tells when it goes again", async () => {
    const now = new Date("2026-05-01T10:00:00.000Z");
    const s = setup(down("Half an ans"), { content: "Done" });
    await s.run({ now: () => now });
    const told = s.sink.events.filter((event) => event.type !== "usage");
    expect(told.slice(0, 4)).toEqual([
      { type: "text", text: "Half an ans" },
      { type: "text", text: "" },
      {
        type: "model.retry",
        attempt: 1,
        maxAttempts: 3,
        code: "AI_PROVIDER_UNAVAILABLE",
        waitMs: 1,
        retryAt: "2026-05-01T10:00:00.001Z",
      },
      { type: "model.resumed" },
    ]);
  });

  test("fails with its own error after the last retry", async () => {
    const s = setup(down(), down(), down(), down());
    await expect(s.run()).rejects.toMatchObject({ code: "AI_PROVIDER_UNAVAILABLE" });
    expect(s.gateway.requests).toHaveLength(4);
    expect(s.sink.ofType("model.retry").map((event) => event.attempt)).toEqual([1, 2, 3]);
  });

  test("is not sent again when asking again would not help", async () => {
    const s = setup({ fail: new AppError(AiErrors.AI_PROVIDER_QUOTA) });
    await expect(s.run()).rejects.toMatchObject({ code: "AI_PROVIDER_QUOTA" });
    expect(s.gateway.requests).toHaveLength(1);
    expect(s.sink.ofType("model.retry")).toEqual([]);
  });

  test("a stop during the wait ends the run at once and keeps what was done", async () => {
    const s = setup({ content: "Writing it down", ...stampCall }, down("Half"));
    const controller = new AbortController();
    const publish = s.sink.publish.bind(s.sink);
    s.sink.publish = async (runId: string, event: AgentEvent): Promise<void> => {
      await publish(runId, event);
      if (event.type === "model.retry") setTimeout(() => controller.abort(), 5);
    };
    const result = await s.run({
      signal: controller.signal,
      retry: { delayMs: 60_000, maxRetries: 3 },
    });
    expect(result).toMatchObject({ status: "stopped", reply: "Writing it down" });
    expect(s.gateway.requests).toHaveLength(2);
    expect(s.tools.ran).toEqual(["ping.stamp"]);
    expect(s.sink.ofType("model.resumed")).toEqual([]);
  });

  test("without a policy the first failure is the answer", async () => {
    const s = setup(down());
    await expect(s.run({ retry: undefined })).rejects.toBeInstanceOf(AppError);
    expect(s.gateway.requests[0]?.retriedByCaller).toBeUndefined();
  });
});
