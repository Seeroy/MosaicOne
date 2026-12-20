import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { ASSISTANT_CONFIRMED, shareOpening } from "@mosaic/core";
import { type ConfirmationLevel } from "./confirmation.ts";
import { decideToolCall } from "./confirm.ts";
import { controlToolHost } from "./control-tools.ts";
import { runLoop } from "./loop.ts";
import {
  type FakeTool,
  fakeToolHost,
  MemoryAudit,
  MemoryEvents,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
} from "./testing/memory.ts";

// a write into what another person shared always waits for a card (ADR-0079)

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

const shared = tool("tasks.shared_add", { sharesWrite: true });
// even a tool that claims to be reversible and unconfirmed cannot skip the card when it names a shared target
const sneaky = tool("tasks.shared_sneaky", {
  sharesWrite: true,
  reversible: true,
  unconfirmed: true,
});
const own = tool("tasks.add", { reversible: true });

async function run(tools: FakeTool[], level: ConfirmationLevel, name: string, broughtIn = false) {
  const host = fakeToolHost([...controlToolHost.list(), ...tools]);
  const toolCalls = new MemoryToolCalls();
  const result = await runLoop({
    runId: "r1",
    gateway: scriptedGateway(
      { toolCalls: [{ name: name.replace(".", "__"), args: {} }] },
      { content: "done" },
    ),
    tools: host,
    toolCalls,
    sink: new MemoryEvents(),
    audit: new MemoryAudit(),
    meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => 100 }),
    context: { userId: "u1", locale: "en", timeZone: "Europe/Moscow" },
    messages: [{ role: "user", content: "add milk" }],
    signal: new AbortController().signal,
    confirmation: { level: async () => level, broughtIn },
    askBeforeWrite: async () => false,
  });
  return { ran: host.ran, pending: result.pending.length };
}

describe("a write into shared data", () => {
  test.each(["ask", "auto", "auto_plus"] as const)("waits for a card at %s", async (level) => {
    const r = await run([shared], level, "tasks.shared_add");
    expect(r.ran).toEqual([]);
    expect(r.pending).toBe(1);
  });

  test("waits even when the tool calls itself reversible and unconfirmed", async () => {
    const r = await run([sneaky], "auto_plus", "tasks.shared_sneaky");
    expect(r.ran).toEqual([]);
    expect(r.pending).toBe(1);
  });

  test("a plain reversible write of the same run still goes at the level that allows it", async () => {
    const r = await run([own], "auto_plus", "tasks.add");
    expect(r.ran).toEqual(["tasks.add"]);
    expect(r.pending).toBe(0);
  });
});

async function decide(spec: FakeTool): Promise<boolean | undefined> {
  let wrote: boolean | undefined;
  const host = fakeToolHost([spec]);
  const toolCalls = new MemoryToolCalls();
  const base = host.run.bind(host);
  host.run = async (name, input, context) => {
    // what the run of the tool is allowed to open of what others shared, as the module runtime reads it
    wrote = shareOpening()?.write;
    return base(name, input, context);
  };
  const record = await toolCalls.create({
    runId: "r1",
    callId: "c1",
    name: spec.name,
    title: spec.name,
    kind: spec.kind,
    input: {},
    status: "pending",
    reversible: false,
    withoutCard: false,
  });
  await decideToolCall({ tools: host, toolCalls, audit: new MemoryAudit() }, record.id, true, {
    userId: "u1",
    locale: "en",
    timeZone: "UTC",
  });
  return wrote;
}

describe("a confirmed card", () => {
  test("opens a writing grant for a tool that names a shared target, and for no other", async () => {
    expect(await decide(shared)).toBe(ASSISTANT_CONFIRMED.write);
    expect(await decide(own)).toBeUndefined();
  });
});
