import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { asksByDefault, type ConfirmationLevel } from "./confirmation.ts";
import { controlToolHost } from "./control-tools.ts";
import { runLoop } from "./loop.ts";
import { type TaskRun } from "./loop/params.ts";
import {
  type FakeTool,
  fakeToolHost,
  MemoryAudit,
  MemoryEvents,
  MemoryPlans,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
  type ScriptedAnswer,
} from "./testing/memory.ts";

// The write policy of a run of a background task (ADR-0051)

const empty = { type: "object", properties: {} };
const tool = (name: string, patch: Partial<FakeTool>): FakeTool => ({
  name,
  label: { ru: name, en: name },
  description: name,
  kind: "write",
  reversible: false,
  inputSchema: empty,
  preview: () => ({ kind: "summary", text: name }),
  run: () => ({ ok: true }),
  ...patch,
});

const note = tool("ping.note", {});
const stamp = tool("ping.stamp", { reversible: true });
const wipe = tool("ping.wipe", { kind: "destructive" });
// a write of an MCP server with "ask before writing" switched off, and one with it on
const free = tool("mcp.free", { unconfirmed: true });
const asked = tool("mcp.asked", { reportsBack: true });
const start = tool("task_start", { alwaysAsks: true });

const calls = (...names: string[]): ScriptedAnswer => ({
  toolCalls: names.map((name) => ({ name: name.replace(".", "__"), args: {} })),
});

async function run(
  tools: FakeTool[],
  level: ConfirmationLevel,
  answers: ScriptedAnswer[],
  options: {
    broughtIn?: boolean;
    attended?: boolean;
    everyWrite?: boolean;
    plans?: MemoryPlans;
  } = {},
) {
  const host = fakeToolHost([...controlToolHost.list(), ...tools]);
  const held: Array<{ waits: boolean }> = [];
  const task: TaskRun = {
    held: async ({ waits }) => {
      held.push({ waits });
    },
  };
  const result = await runLoop({
    runId: "r1",
    gateway: scriptedGateway(...answers, { content: "done" }),
    tools: host,
    toolCalls: new MemoryToolCalls(),
    sink: new MemoryEvents(),
    audit: new MemoryAudit(),
    meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => 100 }),
    context: { userId: "u1", locale: "en", timeZone: "Europe/Moscow" },
    messages: [{ role: "user", content: "step" }],
    signal: new AbortController().signal,
    confirmation: { level: async () => level, broughtIn: options.broughtIn ?? false },
    askBeforeWrite: async () => options.everyWrite ?? false,
    ...(!options.attended && { task, planApproval: "never" as const }),
    ...(options.plans && { plans: options.plans, conversationId: "c1" }),
  });
  return { ran: host.ran, pending: result.pending.length, held };
}

describe("a run of a background task at ask", () => {
  test("every write becomes a card, a reversible one too, and the work goes on", async () => {
    const r = await run([note, stamp, wipe], "ask", [
      calls("ping.note", "ping.stamp", "ping.wipe"),
    ]);
    expect(r.ran).toEqual([]);
    expect(r.pending).toBe(3);
    expect(r.held).toEqual([{ waits: false }, { waits: false }, { waits: false }]);
  });

  test("the owner's ask before any write holds a reversible write at the ask level only", () => {
    expect(asksByDefault(stamp, { everyWrite: true })).toBe(true);
    expect(asksByDefault({ ...stamp, unconfirmed: true }, { everyWrite: true })).toBe(true);
    expect(asksByDefault({ ...stamp, kind: "read" }, { everyWrite: true })).toBe(false);
    expect(asksByDefault(stamp)).toBe(false);
  });

  test("in an answer to the owner a reversible write still runs at once", async () => {
    const r = await run([stamp], "ask", [calls("ping.stamp")], { attended: true });
    expect(r.ran).toEqual(["ping.stamp"]);
  });

  test("with ask before any write an answer to the owner holds what would run at once", async () => {
    const r = await run([stamp, free], "ask", [calls("ping.stamp", "mcp.free")], {
      attended: true,
      everyWrite: true,
    });
    expect(r.ran).toEqual([]);
    expect(r.pending).toBe(2);
  });

  test("a level the owner raised does not follow ask before any write", async () => {
    const r = await run([stamp], "auto", [calls("ping.stamp")], {
      attended: true,
      everyWrite: true,
    });
    expect(r.ran).toEqual(["ping.stamp"]);
  });

  test("an MCP server that does not ask is written to at once", async () => {
    const r = await run([free], "ask", [calls("mcp.free")]);
    expect(r.ran).toEqual(["mcp.free"]);
    expect(r.pending).toBe(0);
  });

  test("a card the next step depends on makes the task wait and holds the writes after it", async () => {
    const r = await run([asked, free], "ask", [calls("mcp.asked"), calls("mcp.free")]);
    expect(r.ran).toEqual([]);
    expect(r.held[0]).toEqual({ waits: true });
  });

  test("a question makes the task wait", async () => {
    const r = await run([], "auto_plus", [
      { toolCalls: [{ name: "ask_user", args: { question: "Which?", options: ["a", "b"] } }] },
    ]);
    expect(r.held).toEqual([{ waits: true }]);
  });
});

describe("the level of a task", () => {
  test("auto writes at once and keeps the card of a deletion", async () => {
    const r = await run([note, stamp, wipe], "auto", [
      calls("ping.note", "ping.stamp", "ping.wipe"),
    ]);
    expect(r.ran).toEqual(["ping.note", "ping.stamp"]);
    expect(r.pending).toBe(1);
  });

  test("auto keeps its cards after content somebody else wrote", async () => {
    const r = await run([note], "auto", [calls("ping.note")], { broughtIn: true });
    expect(r.ran).toEqual([]);
  });

  test("auto plus runs everything", async () => {
    const r = await run([note, wipe, asked], "auto_plus", [
      calls("ping.note", "ping.wipe", "mcp.asked"),
    ]);
    expect(r.ran).toEqual(["ping.note", "ping.wipe", "mcp.asked"]);
    expect(r.pending).toBe(0);
  });

  test("starting a task keeps its card even in auto plus", async () => {
    const r = await run([start], "auto_plus", [calls("task_start")], { attended: true });
    expect(r.ran).toEqual([]);
    expect(r.pending).toBe(1);
  });

  test("the plan of a task never waits, whatever it holds", async () => {
    const plans = new MemoryPlans();
    const r = await run(
      [],
      "ask",
      [
        {
          toolCalls: [
            {
              name: "update_plan",
              args: { steps: [{ text: "Wipe", action: "delete", status: "pending" }] },
            },
          ],
        },
      ],
      { plans },
    );
    expect(r.pending).toBe(0);
    expect(plans.plan?.steps).toHaveLength(1);
  });
});
