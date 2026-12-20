import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { cardGroup, parseCardGroup } from "./card-group.ts";
import { controlToolHost } from "./control-tools.ts";
import { RunCostLimit } from "./forced-end.ts";
import { runLoop } from "./loop.ts";
import { runAgent } from "./runner.ts";
import {
  type FakeTool,
  fakeToolHost,
  MemoryAudit,
  MemoryConversation,
  MemoryEvents,
  MemoryPlans,
  MemoryRuns,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
  type ScriptedAnswer,
} from "./testing/memory.ts";
import { inTurnOrder } from "./turn-order.ts";

const context = { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" };

const tool = (name: string, run: NonNullable<FakeTool["run"]>): FakeTool => ({
  name,
  label: { ru: name, en: name },
  description: name,
  kind: "read",
  reversible: false,
  inputSchema: { type: "object", properties: {} },
  run,
});

function setup(tools: FakeTool[], ...answers: ScriptedAnswer[]) {
  return {
    gateway: scriptedGateway(...answers),
    tools: fakeToolHost(tools),
    toolCalls: new MemoryToolCalls(),
    sink: new MemoryEvents(),
    audit: new MemoryAudit(),
    meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => 100 }),
  };
}

const input = {
  runId: "r1",
  context,
  messages: [{ role: "user" as const, content: "hi" }],
};

const call = (name: string): ScriptedAnswer => ({ toolCalls: [{ name, args: {} }] });

const broken = tool("ping.broken", () => {
  throw new Error("the disk is full");
});
const fine = tool("ping.fine", () => ({ ok: true }));

describe("the same error three times", () => {
  test("stops the run with a typed error", async () => {
    const s = setup([broken], call("ping__broken"), call("ping__broken"), call("ping__broken"), {
      content: "never asked",
    });
    const result = await runLoop({ ...s, ...input, signal: new AbortController().signal });
    expect(result).toMatchObject({
      status: "failed",
      error: { code: "AGENT_TOOL_ERROR_REPEATED", params: { tool: "ping.broken" } },
    });
    expect(s.gateway.requests).toHaveLength(3);
  });

  test("is counted anew after a call that worked", async () => {
    const s = setup(
      [broken, fine],
      call("ping__broken"),
      call("ping__broken"),
      call("ping__fine"),
      call("ping__broken"),
      { content: "done" },
    );
    const result = await runLoop({ ...s, ...input, signal: new AbortController().signal });
    expect(result.status).toBe("completed");
  });
});

describe("the cost limit of an answer", () => {
  test("ends the run as failed and names the limit", async () => {
    const controller = new AbortController();
    const costly = tool("ping.costly", () => {
      controller.abort(new RunCostLimit(30));
      return { ok: true };
    });
    const s = setup([costly], call("ping__costly"), { content: "never asked" });
    const runs = new MemoryRuns();
    await runAgent(
      { ...s, runs, conversations: new MemoryConversation([]) },
      {
        runId: "r1",
        conversationId: "c1",
        triggerMessageId: "m0",
        userText: "hello",
        context,
        mode: "hub",
        signal: controller.signal,
      },
    );
    expect(runs.state.result).toMatchObject({
      status: "failed",
      error: { code: "AGENT_RUN_COST_LIMIT", params: { limitRub: 30 } },
    });
    expect(s.gateway.requests).toHaveLength(1);
  });
});

describe("approving plans", () => {
  const plan: ScriptedAnswer = {
    toolCalls: [
      {
        name: "update_plan",
        args: { steps: [{ text: "Look", action: "read", status: "pending" }] },
      },
    ],
  };

  for (const planApproval of ["soft", "always"] as const)
    test(`a plan that only reads: ${planApproval}`, async () => {
      const s = setup([...controlToolHost.list()], plan, { content: "x" });
      const result = await runLoop({
        ...s,
        ...input,
        plans: new MemoryPlans(),
        conversationId: "c1",
        planApproval,
        signal: new AbortController().signal,
      });
      expect(result.pending).toHaveLength(planApproval === "always" ? 1 : 0);
    });
});

describe("one card for the drafts of a step", () => {
  test("writes of one step share it, a deletion never does", () => {
    expect(cardGroup({ runId: "r", step: 2, kind: "write" })).toBe("r:2");
    expect(cardGroup({ runId: "r", step: 2, kind: "destructive" })).toBeNull();
    expect(cardGroup({ runId: "r", step: 0, kind: "write" })).toBeNull();
  });

  test("only a well formed name of a group is read back", () => {
    const runId = "01a227a9-c540-750d-9497-9565d6a3dca6";
    expect(parseCardGroup(`${runId}:3`)).toEqual({ runId, step: 3 });
    expect(parseCardGroup(`${runId}:x`)).toBeNull();
  });
});

describe("the order of a talk with messages in the queue", () => {
  test("an answer given while a message waited stands before that message", () => {
    const said = [
      { id: "1", runId: "a", role: "user" },
      { id: "2", runId: "b", role: "user" },
      { id: "3", runId: "b", role: "user" },
      { id: "4", runId: "a", role: "assistant" },
      { id: "5", runId: "b", role: "assistant" },
    ];
    const triggers = new Map([
      ["a", "1"],
      ["b", "2"],
    ]);
    expect(inTurnOrder(said, triggers).map((message) => message.id)).toEqual([
      "1",
      "4",
      "2",
      "3",
      "5",
    ]);
  });
});
