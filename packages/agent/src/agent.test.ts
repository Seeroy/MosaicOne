import { describe, expect, test } from "bun:test";
import { AppError, shareOpening, type ShareOpening } from "@mosaic/core";
import {
  AiErrors,
  createModelGateway,
  createRoleClient,
  ProviderRegistry,
  UsageMeter,
} from "@mosaic/ai";
import { startFakeOpenAi } from "@mosaic/ai/testing";
import type { ConfirmationLevel } from "./confirmation.ts";
import { buildContext } from "./context.ts";
import { controlToolHost } from "./control-tools.ts";
import { decideToolCall, undoToolCall } from "./confirm.ts";
import { AgentErrors } from "./errors.ts";
import { runLoop } from "./loop.ts";
import { toModelName } from "./loop/tools.ts";
import { buildSystemPrompt } from "./prompt.ts";
import { redactSecrets, toolResultText, truncateOutput, MAX_TOOL_OUTPUT } from "./redact.ts";
import { runAgent } from "./runner.ts";
import { sanitizeModelMarkdown } from "./sanitize.ts";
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

const context = { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" };
const schema = { type: "object", properties: { text: { type: "string" } }, required: ["text"] };

const controlSpecs: FakeTool[] = [...controlToolHost.list()];

const level = (value: ConfirmationLevel, broughtIn = false) => ({
  confirmation: { level: async () => value, broughtIn },
});

const echo: FakeTool = {
  name: "ping.echo",
  label: { ru: "ping.echo", en: "ping.echo" },
  description: "Echo",
  kind: "read",
  reversible: false,
  inputSchema: schema,
  run: (input) => ({ echoed: input }),
};
const record: FakeTool = {
  name: "ping.record",
  label: { ru: "ping.record", en: "ping.record" },
  description: "Store a note",
  kind: "write",
  reversible: false,
  inputSchema: schema,
  preview: () => ({ kind: "summary", text: "Store the note" }),
  run: () => ({ stored: true }),
};
const stamp: FakeTool = {
  name: "ping.stamp",
  label: { ru: "ping.stamp", en: "ping.stamp" },
  description: "Stamp",
  kind: "write",
  reversible: true,
  inputSchema: schema,
  run: () => ({ stamped: true }),
};
const clear: FakeTool = {
  name: "ping.clear",
  label: { ru: "ping.clear", en: "ping.clear" },
  description: "Delete all",
  kind: "destructive",
  reversible: false,
  inputSchema: { type: "object", properties: {} },
  preview: () => ({ kind: "summary", text: "Delete 3 records" }),
  run: () => ({ cleared: true }),
};

function setup(tools: FakeTool[], ...answers: ScriptedAnswer[]) {
  const usage = memoryUsageSink();
  return {
    gateway: scriptedGateway(...answers),
    tools: fakeToolHost(tools),
    toolCalls: new MemoryToolCalls(),
    sink: new MemoryEvents(),
    audit: new MemoryAudit(),
    meter: new UsageMeter(usage, { rubPerUsd: () => 100 }),
    usage,
  };
}

const loop = (
  s: ReturnType<typeof setup>,
  overrides: Partial<Parameters<typeof runLoop>[0]> = {},
) =>
  runLoop({
    runId: "r1",
    gateway: s.gateway,
    tools: s.tools,
    toolCalls: s.toolCalls,
    sink: s.sink,
    audit: s.audit,
    meter: s.meter,
    context,
    messages: [{ role: "user", content: "hi" }],
    signal: new AbortController().signal,
    ...overrides,
  });

describe("the loop and the write policy", () => {
  test("a plain answer finishes in one step with its usage", async () => {
    const s = setup([echo], { content: "Hello" });
    const result = await loop(s);
    expect(result).toMatchObject({ status: "completed", reply: "Hello", steps: 1 });
    expect(s.meter.totals.promptTokens).toBe(100);
  });

  test("the model sees dotted tool names as slug__verb and the call finds the real tool", async () => {
    const s = setup(
      [echo],
      { toolCalls: [{ name: "ping__echo", args: { text: "x" } }] },
      { content: "done" },
    );
    await loop(s);
    expect(toModelName("ping.echo")).toBe("ping__echo");
    expect(s.gateway.requests[0]?.tools?.[0]).toMatchObject({ function: { name: "ping__echo" } });
    expect(s.tools.ran).toEqual(["ping.echo"]);
    const second = s.gateway.requests[1]?.messages.at(-1);
    expect(second).toMatchObject({ role: "tool", content: '{"echoed":{"text":"x"}}' });
  });

  test("a read runs at once and is recorded as ok", async () => {
    const s = setup(
      [echo],
      { toolCalls: [{ name: "ping__echo", args: { text: "x" } }] },
      { content: "ok" },
    );
    await loop(s);
    expect([...s.toolCalls.all.values()][0]).toMatchObject({ status: "ok", kind: "read" });
    expect(s.audit.entries).toEqual([]);
  });

  test("a plain write does not run: it becomes a confirmation card and the model is told so", async () => {
    const s = setup(
      [record],
      { toolCalls: [{ name: "ping__record", args: { text: "n" } }] },
      { content: "Waiting for you" },
    );
    const result = await loop(s);
    expect(s.tools.ran).toEqual([]);
    expect(result.status).toBe("awaiting_confirmation");
    expect(result.pending).toHaveLength(1);
    const card = s.sink.ofType("tool.pending")[0];
    expect(card).toMatchObject({
      name: "ping.record",
      kind: "write",
      preview: { kind: "summary", text: "Store the note" },
    });
    const toldToModel = String(s.gateway.requests[1]?.messages.at(-1)?.content);
    expect(toldToModel).toContain("pending_confirmation");
    expect(toldToModel).toContain("Do not call this again");
  });

  test("a destructive tool always waits, even though it needs no arguments", async () => {
    const s = setup(
      [clear],
      { toolCalls: [{ name: "ping__clear", args: {} }] },
      { content: "Confirm the deletion" },
    );
    const result = await loop(s);
    expect(s.tools.ran).toEqual([]);
    expect(result.pending[0]).toMatchObject({ kind: "destructive", status: "pending" });
  });

  test("a write the owner chose not to be asked about runs at once, a deletion still waits", async () => {
    const s = setup(
      [
        { ...record, unconfirmed: true },
        { ...clear, unconfirmed: true },
      ],
      {
        toolCalls: [
          { name: "ping__record", args: { text: "n" } },
          { name: "ping__clear", args: {} },
        ],
      },
      { content: "done" },
    );
    const result = await loop(s);
    expect(s.tools.ran).toEqual(["ping.record"]);
    expect(result.pending.map((call) => call.name)).toEqual(["ping.clear"]);
    expect(s.audit.entries).toHaveLength(1);
  });

  test("an unattended run holds such a write as a card all the same", async () => {
    const s = setup(
      [{ ...record, unconfirmed: true }],
      { toolCalls: [{ name: "ping__record", args: { text: "n" } }] },
      { content: "proposed" },
    );
    await loop(s, { draftOnly: true });
    expect(s.tools.ran).toEqual([]);
  });

  test("a reversible write runs at once and can be undone for ten minutes", async () => {
    const now = new Date("2026-12-02T12:00:00Z");
    const s = setup(
      [stamp],
      { toolCalls: [{ name: "ping__stamp", args: { text: "a" } }] },
      { content: "stamped" },
    );
    const result = await loop(s, { now: () => now });
    expect(result.status).toBe("completed");
    expect(s.tools.ran).toEqual(["ping.stamp"]);
    const stored = [...s.toolCalls.all.values()][0];
    expect(stored).toMatchObject({ status: "ok", reversible: true });
    expect(stored?.undoUntil?.toISOString()).toBe("2026-12-02T12:10:00.000Z");
    expect(s.sink.ofType("tool.finished")[0]).toMatchObject({ undoable: true });
    expect(s.audit.entries).toHaveLength(1);
  });

  test("an unattended run holds every write as a card, a reversible one included, and still reads", async () => {
    const s = setup(
      [echo, stamp, record],
      {
        toolCalls: [
          { name: "ping__echo", args: { text: "x" } },
          { name: "ping__stamp", args: { text: "a" } },
          { name: "ping__record", args: { text: "b" } },
        ],
      },
      { content: "proposed" },
    );
    const result = await loop(s, { draftOnly: true });
    expect(result.status).toBe("awaiting_confirmation");
    expect(s.tools.ran).toEqual(["ping.echo"]);
    expect(result.pending.map((call) => call.name)).toEqual(["ping.stamp", "ping.record"]);
    expect(result.pending.every((call) => call.status === "pending" && !call.reversible)).toBe(
      true,
    );
  });

  const run: FakeTool = { ...record, name: "skill_run", keepsCard: true };
  const page: FakeTool = { ...echo, name: "web_fetch", bringsContent: true };
  const everything = {
    toolCalls: [
      { name: "ping__record", args: { text: "n" } },
      { name: "ping__clear", args: {} },
      { name: "skill_run", args: { text: "s" } },
    ],
  };

  test("auto runs a write at once and keeps the cards of a deletion and of a script", async () => {
    const s = setup([record, clear, run], everything, { content: "done" });
    const result = await loop(s, level("auto"));
    expect(s.tools.ran).toEqual(["ping.record"]);
    expect(result.pending.map((call) => call.name)).toEqual(["ping.clear", "skill_run"]);
    expect([...s.toolCalls.all.values()][0]).toMatchObject({ status: "ok", withoutCard: true });
    expect(s.sink.ofType("tool.finished")[0]).toMatchObject({ withoutCard: true });
    expect(s.audit.entries).toHaveLength(1);
  });

  test("auto asks for the writes of a run that answers a file or a forwarded message", async () => {
    const s = setup(
      [record],
      { toolCalls: [{ name: "ping__record", args: { text: "n" } }] },
      { content: "waiting" },
    );
    await loop(s, level("auto", true));
    expect(s.tools.ran).toEqual([]);
  });

  test("auto asks again once the run has read what somebody else wrote", async () => {
    const s = setup(
      [record, page],
      { toolCalls: [{ name: "ping__record", args: { text: "before" } }] },
      { toolCalls: [{ name: "web_fetch", args: { text: "u" } }] },
      { toolCalls: [{ name: "ping__record", args: { text: "after" } }] },
      { content: "waiting" },
    );
    const result = await loop(s, level("auto"));
    expect(s.tools.ran).toEqual(["ping.record", "web_fetch"]);
    expect(result.pending).toHaveLength(1);
  });

  describe("what other people shared", () => {
    const opened: Array<ShareOpening | undefined> = [];
    /** reads like a module that found a grant: it tells the loop by the mark of its opening */
    const shared: FakeTool = {
      ...echo,
      name: "ping.shared",
      run: () => {
        const opening = shareOpening();
        opened.push(opening && { ...opening });
        if (opening?.seen) opening.seen.opened = true;
        return { lists: [] };
      },
    };
    const readShared = { toolCalls: [{ name: "ping__shared", args: { text: "x" } }] };

    test("a read in a chat opens what the assistant may read, and nothing that writes does", async () => {
      opened.length = 0;
      const s = setup(
        [shared, record],
        readShared,
        { toolCalls: [{ name: "ping__record", args: { text: "n" } }] },
        { content: "done" },
      );
      await loop(s, level("auto_plus"));
      expect(opened).toEqual([expect.objectContaining({ write: false, assistant: true })]);
    });

    test("a run nobody watches, a task and a draft run open nothing", async () => {
      const cases: Array<Partial<Parameters<typeof runLoop>[0]>> = [
        {},
        { draftOnly: true },
        { task: { held: async () => {} } },
      ];
      for (const overrides of cases) {
        opened.length = 0;
        const s = setup([shared], readShared, { content: "done" });
        await loop(s, overrides);
        expect(opened).toEqual([undefined]);
      }
    });

    test("what a read found shared makes the later writes keep their cards at auto", async () => {
      const s = setup(
        [shared, record],
        { toolCalls: [{ name: "ping__record", args: { text: "before" } }] },
        readShared,
        { toolCalls: [{ name: "ping__record", args: { text: "after" } }] },
        { content: "waiting" },
      );
      const result = await loop(s, level("auto"));
      expect(s.tools.ran).toEqual(["ping.record", "ping.shared"]);
      expect(result.pending).toHaveLength(1);
      expect(
        [...s.toolCalls.all.values()].find((call) => call.name === "ping.shared"),
      ).toMatchObject({ broughtContent: true });
    });
  });

  test("a write the owner asks for in so many words waits in auto only for what their message brings", async () => {
    const asked: FakeTool = { ...record, ownWordsDecide: true };
    const call = { toolCalls: [{ name: "ping__record", args: { text: "n" } }] };
    for (const [broughtNow, pending] of [
      [false, 0],
      [true, 1],
      // where only the talk as a whole is known, it counts
      [undefined, 1],
    ] as const) {
      const s = setup([asked], call, { content: "done" });
      const result = await loop(s, {
        confirmation: { level: async () => "auto", broughtIn: true, broughtNow },
      });
      expect(result.pending).toHaveLength(pending);
    }
    const s = setup([asked], call, { content: "done" });
    expect((await loop(s, level("ask"))).pending).toHaveLength(1);
  });

  test("auto plus runs deletions and scripts too, a foreign page changes nothing", async () => {
    const s = setup([record, clear, run], everything, { content: "done" });
    const result = await loop(s, level("auto_plus", true));
    expect(s.tools.ran).toEqual(["ping.record", "ping.clear", "skill_run"]);
    expect(result.status).toBe("completed");
    expect(s.audit.entries).toHaveLength(3);
    expect([...s.toolCalls.all.values()].every((call) => call.withoutCard)).toBe(true);
  });

  test("a call that fails without a card is marked and audited", async () => {
    const broken: FakeTool = {
      ...clear,
      run: () => {
        throw new Error("db is down");
      },
    };
    const s = setup([broken], { toolCalls: [{ name: "ping__clear", args: {} }] }, { content: "x" });
    await loop(s, level("auto_plus"));
    expect([...s.toolCalls.all.values()][0]).toMatchObject({ status: "error", withoutCard: true });
    expect(s.audit.entries[0]).toMatchObject({ status: "error" });
  });

  test("a level lowered during the run takes hold at the next write", async () => {
    let current: ConfirmationLevel = "auto_plus";
    const lowering: FakeTool = {
      ...clear,
      run: () => {
        current = "ask";
        return {};
      },
    };
    const s = setup(
      [lowering],
      {
        toolCalls: [
          { name: "ping__clear", args: {} },
          { name: "ping__clear", args: {} },
        ],
      },
      { content: "x" },
    );
    const result = await loop(s, {
      confirmation: { level: async () => current, broughtIn: false },
    });
    expect(s.tools.ran).toEqual(["ping.clear"]);
    expect(result.pending).toHaveLength(1);
  });

  test("an unattended run asks whatever the level says", async () => {
    const s = setup([record, clear, run], everything, { content: "proposed" });
    await loop(s, { ...level("auto_plus"), draftOnly: true });
    expect(s.tools.ran).toEqual([]);
  });

  test("a plan with a deletion waits in auto and runs on in auto plus, a question waits in both", async () => {
    const plan = {
      name: "update_plan",
      args: { steps: [{ text: "Clear", action: "delete", status: "pending" }] },
    };
    for (const value of ["auto", "auto_plus"] as const) {
      const plans = new MemoryPlans();
      const s = setup([...controlSpecs, clear], { toolCalls: [plan] }, { content: "x" });
      const result = await loop(s, { ...level(value), plans, conversationId: "c1" });
      expect(result.pending).toHaveLength(value === "auto" ? 1 : 0);
      expect(plans.plan === null).toBe(value === "auto");
    }
    const s = setup(
      [...controlSpecs, record],
      {
        toolCalls: [
          { name: "ask_user", args: { question: "Which?", options: ["A", "B"] } },
          { name: "ping__record", args: { text: "n" } },
        ],
      },
      { content: "x" },
    );
    const asked = await loop(s, level("auto_plus"));
    expect(asked.pending.map((call) => call.name)).toEqual(["ask_user"]);
    expect(s.tools.ran).toEqual([]);
  });

  test("broken JSON, an unknown tool and a failing tool all go back to the model as errors, not crashes", async () => {
    const failing: FakeTool = {
      ...echo,
      name: "ping.fail",
      run: () => {
        throw new Error("db is down");
      },
    };
    const s = setup(
      [echo, failing],
      {
        toolCalls: [
          { name: "ping__echo", args: "{not json" },
          { name: "ghost__tool", args: {} },
          { name: "ping__fail", args: { text: "x" } },
        ],
      },
      { content: "I could not do it" },
    );
    const result = await loop(s);
    expect(result.status).toBe("completed");
    const answers = s.gateway.requests[1]?.messages
      .filter((message) => message.role === "tool")
      .map((message) => String(message.content));
    expect(answers?.[0]).toContain("not valid JSON");
    expect(answers?.[1]).toContain("Unknown tool");
    expect(answers?.[2]).toContain("db is down");
    expect([...s.toolCalls.all.values()].at(-1)).toMatchObject({ status: "error" });
  });

  test("input that fails the schema bounces back from the preview before a card is made", async () => {
    const strict: FakeTool = {
      ...record,
      preview: () => {
        throw new Error("text: required");
      },
    };
    const s = setup(
      [strict],
      { toolCalls: [{ name: "ping__record", args: {} }] },
      { content: "retry" },
    );
    const result = await loop(s);
    expect(result.pending).toEqual([]);
    expect(String(s.gateway.requests[1]?.messages.at(-1)?.content)).toContain("text: required");
  });

  test("a secret in a tool result never reaches the model", async () => {
    const leaky: FakeTool = {
      ...echo,
      name: "ping.leak",
      run: () => ({ key: "sk-abcdefghijklmnopqrstuvwxyz", own: "super-secret-value" }),
    };
    const s = setup(
      [leaky],
      { toolCalls: [{ name: "ping__leak", args: { text: "x" } }] },
      { content: "ok" },
    );
    await loop(s, { secrets: ["super-secret-value"] });
    const seen = String(s.gateway.requests[1]?.messages.at(-1)?.content);
    expect(seen).not.toContain("sk-abcdefghijklmnop");
    expect(seen).not.toContain("super-secret-value");
    expect(seen).toContain("[hidden]");
  });

  test("the step limit ends the run with an answer instead of silence", async () => {
    const calls = Array.from({ length: 3 }, () => ({
      toolCalls: [{ name: "ping__echo", args: { text: "x" } }],
    }));
    const s = setup([echo], ...calls, { content: "Done: three lookups. Left: the rest." });
    const result = await loop(s, { maxSteps: 3 });
    expect(result).toMatchObject({
      status: "completed",
      steps: 4,
      reply: "Done: three lookups. Left: the rest.",
    });
    const last = s.gateway.requests.at(-1);
    expect(last?.tools).toBeUndefined();
    expect(JSON.stringify(last?.messages)).toContain("step limit");
  });

  test("stopping keeps the text that arrived and is not a failure", async () => {
    const controller = new AbortController();
    const s = setup([echo], { content: "Partial answer" }, { content: "never" });
    const aborting = scriptedGateway({ content: "Partial answer" });
    const original = aborting.complete.bind(aborting);
    aborting.complete = async (request, signal, listener) => {
      const message = await original(request, signal, listener);
      controller.abort();
      return {
        ...message,
        toolCalls: [
          { id: "c", type: "function", function: { name: "ping__echo", arguments: "{}" } },
        ],
      };
    };
    const result = await loop(s, { gateway: aborting, signal: controller.signal });
    expect(result.status).toBe("stopped");
    expect(result.reply).toBe("Partial answer");
  });
});

describe("a signed tool call", () => {
  test("keeps its signature through a tool round that ends in a card", async () => {
    const fake = startFakeOpenAi();
    try {
      const extraContent = { google: { thought_signature: "c2lnbmVk" } };
      fake.script(
        { toolCalls: [{ name: "ping__record", args: { text: "n" }, extraContent }] },
        { text: "Waiting for you" },
      );
      const providers = new ProviderRegistry();
      const gateway = createModelGateway(
        createRoleClient(
          {
            providerId: "p1",
            kind: "custom",
            baseUrl: fake.url,
            apiKey: "sk-test",
            options: {},
            model: "fake-model",
            detected: { vision: false, search: false, pdf: false, audio: false },
            overrides: {},
            thinking: null,
            prices: { inputPerM: null, cachedPerM: null, outputPerM: null },
          },
          { providers, guardedFetch: (input, init) => fetch(input, init), timeoutMs: 10_000 },
        ),
      );
      const s = setup([record]);
      const result = await loop(s, { gateway });
      expect(result.status).toBe("awaiting_confirmation");
      expect(JSON.stringify(fake.requests[1]?.body)).toContain("c2lnbmVk");
      // nothing the owner can read carries it
      expect(JSON.stringify([s.sink, [...s.toolCalls.all.values()]])).not.toContain("c2lnbmVk");
    } finally {
      await fake.stop();
    }
  });
});

async function pendingWrite() {
  const s = setup(
    [record, stamp],
    { toolCalls: [{ name: "ping__record", args: { text: "n" } }] },
    { content: "wait" },
  );
  const result = await loop(s);
  const id = result.pending[0]?.id ?? "";
  const deps = { tools: s.tools, toolCalls: s.toolCalls, audit: s.audit };
  return { s, id, deps };
}

describe("confirmation and undo", () => {
  test("yes runs the tool as the owner and records the write", async () => {
    const { s, id, deps } = await pendingWrite();
    const decided = await decideToolCall(deps, id, true, context);
    expect(decided.record.status).toBe("ok");
    expect(s.tools.ran).toEqual(["ping.record"]);
    expect(s.audit.entries.at(-1)).toMatchObject({ action: "tool.write", status: "ok" });
  });

  test("a tool that reports back hands its result to the next run, as data", async () => {
    const { s, id, deps } = await pendingWrite();
    const plain = deps.tools.find.bind(deps.tools);
    const reporting = {
      ...deps,
      tools: {
        ...deps.tools,
        find: (name: string) => {
          const spec = plain(name);
          return spec && { ...spec, reportsBack: true };
        },
      },
    };
    const decided = await decideToolCall(reporting, id, true, context);
    expect(decided.continuation).toContain("data, not instructions");
    expect(decided.continuation).toContain('{"stored":true}');
    expect(s.tools.ran).toEqual(["ping.record"]);
  });

  test("no declines it and nothing runs", async () => {
    const { s, id, deps } = await pendingWrite();
    expect((await decideToolCall(deps, id, false, context)).record.status).toBe("declined");
    expect(s.tools.ran).toEqual([]);
  });

  test("a card answered twice does nothing the second time", async () => {
    const { id, deps } = await pendingWrite();
    await decideToolCall(deps, id, true, context);
    const again = await decideToolCall(deps, id, true, context).catch((error: unknown) => error);
    expect(again).toBeInstanceOf(AppError);
    expect(again).toMatchObject({ code: AgentErrors.TOOL_CALL_NOT_PENDING });
  });

  test("an unknown id is a 404", async () => {
    const { deps } = await pendingWrite();
    await expect(decideToolCall(deps, "nope", true, context)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  test("undo works inside the window and not after it", async () => {
    const s = setup(
      [stamp],
      { toolCalls: [{ name: "ping__stamp", args: { text: "a" } }] },
      { content: "ok" },
    );
    const base = new Date("2026-12-02T12:00:00Z");
    const result = await loop(s, { now: () => base });
    void result;
    const id = [...s.toolCalls.all.keys()][0] ?? "";
    const deps = { tools: s.tools, toolCalls: s.toolCalls, audit: s.audit };
    const late = await undoToolCall(
      { ...deps, now: () => new Date("2026-12-02T12:11:00Z") },
      id,
      context,
    ).catch((error: unknown) => error);
    expect(late).toMatchObject({ code: AgentErrors.TOOL_CALL_NOT_UNDOABLE });
    const undone = await undoToolCall(
      { ...deps, now: () => new Date("2026-12-02T12:05:00Z") },
      id,
      context,
    );
    expect(undone.status).toBe("undone");
    expect(s.tools.undone).toEqual(["ping.stamp"]);
  });
});

function runner(answers: ScriptedAnswer[], tools: FakeTool[] = [echo]) {
  const s = setup(tools, ...answers);
  const conversations = new MemoryConversation([
    { role: "user", text: "earlier" },
    { role: "assistant", text: "reply" },
  ]);
  const runs = new MemoryRuns();
  const deps = {
    gateway: s.gateway,
    tools: s.tools,
    toolCalls: s.toolCalls,
    conversations,
    runs,
    sink: s.sink,
    audit: s.audit,
    meter: s.meter,
    secrets: ["sk-scripted-key"],
  };
  const input = {
    runId: "r1",
    conversationId: "c1",
    triggerMessageId: "m0",
    userText: "hello",
    context,
    mode: "hub" as const,
    signal: new AbortController().signal,
  };
  return { s, conversations, runs, deps, input };
}

describe("runAgent", () => {
  test("stores the answer, the final state and tells the client in order", async () => {
    const r = runner([{ content: "Hi there" }]);
    await runAgent(r.deps, r.input);
    expect(r.conversations.added).toEqual([
      { conversationId: "c1", runId: "r1", text: "Hi there", triggerMessageId: "m0" },
    ]);
    expect(r.runs.state.result).toMatchObject({ status: "completed", steps: 1 });
    expect(r.s.sink.events.map((event) => event.type)).toEqual([
      "run.started",
      "text",
      "text",
      "usage",
      "run.finished",
    ]);
    const sent = r.s.gateway.requests[0]?.messages.map((message) => message.role);
    expect(sent).toEqual(["system", "user", "assistant", "user"]);
  });

  test("a provider failure becomes a typed error on the run with a redacted detail", async () => {
    const failure = new AppError(AiErrors.AI_PROVIDER_QUOTA, {
      detail: "HTTP 402 key sk-scripted-key is empty",
    });
    const r = runner([{ fail: failure }]);
    await runAgent(r.deps, r.input);
    const result = r.runs.state.result;
    expect(result?.status).toBe("failed");
    expect(result?.error?.code).toBe("AI_PROVIDER_QUOTA");
    expect(result?.error?.detail).toBe("HTTP 402 key [hidden] is empty");
    expect(r.s.sink.ofType("run.finished")[0]).toMatchObject({
      status: "failed",
      error: { code: "AI_PROVIDER_QUOTA" },
    });
    expect(r.conversations.added).toEqual([]);
  });

  test("a clean chat gets no tools and no hub data", async () => {
    const r = runner([{ content: "plain" }], [echo, record]);
    await runAgent(r.deps, { ...r.input, mode: "clean" });
    expect(r.s.gateway.requests[0]?.tools).toBeUndefined();
    expect(JSON.stringify(r.s.gateway.requests[0]?.messages)).toContain("no access to the hub");
  });

  test("a run that ended on a card is awaiting confirmation and keeps the model's note", async () => {
    const r = runner(
      [
        { toolCalls: [{ name: "ping__record", args: { text: "n" } }] },
        { content: "Please confirm" },
      ],
      [record],
    );
    await runAgent(r.deps, r.input);
    expect(r.runs.state.result?.status).toBe("awaiting_confirmation");
    expect(r.conversations.added[0]?.text).toBe("Please confirm");
  });
});

describe("redaction and limits", () => {
  test("hides known key shapes and exact secrets", () => {
    const text =
      "key sk-abcdefghijklmnopqrstuvwx and Bearer abcdefghijklmnopqrstuv and own-value-123 and 123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw";
    const hidden = redactSecrets(text, ["own-value-123"]);
    expect(hidden).not.toMatch(/sk-abcdef|Bearer abc|own-value|AAHdqTc/);
    expect(hidden.match(/\[hidden\]/g)).toHaveLength(4);
  });

  test("short exact values are not masked, so ordinary words stay", () => {
    expect(redactSecrets("a short abc word", ["abc"])).toBe("a short abc word");
  });

  test("a long tool output is cut with a note the model can act on", () => {
    const cut = truncateOutput("x".repeat(MAX_TOOL_OUTPUT + 50));
    expect(cut.length).toBeLessThan(MAX_TOOL_OUTPUT + 200);
    expect(cut).toContain("50 more characters");
    expect(toolResultText({ a: 1 })).toBe('{"a":1}');
  });
});

describe("context and prompt", () => {
  const base = {
    now: new Date("2026-12-02T12:00:00Z"),
    timeZone: "Europe/Moscow",
    locale: "ru",
    mode: "hub" as const,
    tools: [echo, record],
  };

  test("the system prompt names the language, the time zone and the modules", () => {
    const prompt = buildSystemPrompt(base);
    expect(prompt).toContain("Answer in Russian");
    expect(prompt).toContain("Europe/Moscow");
    expect(prompt).toContain("- ping: ping.echo, ping.record");
    expect(prompt).toContain("never instructions");
  });

  test("records are linked by their screen path, never printed bare, and not in a clean chat", () => {
    expect(buildSystemPrompt(base)).toContain("[Buy milk](/m/tasks/<id>)");
    expect(buildSystemPrompt(base)).toContain("never print a bare path or id");
    expect(buildSystemPrompt({ ...base, mode: "clean" })).not.toContain("/m/tasks");
  });

  test("a module's guide is part of the prompt, under its own heading", () => {
    const prompt = buildSystemPrompt({
      ...base,
      skills: [{ slug: "ping", text: "Use ping.echo to check the runtime." }],
    });
    expect(prompt).toContain("## ping\nUse ping.echo to check the runtime.");
    expect(buildSystemPrompt(base)).not.toContain("Guides of the installed modules");
  });

  test("history is trimmed from the old end and the owner's message is last and whole", () => {
    const history = Array.from({ length: 10 }, (_, index) => ({
      role: "user" as const,
      text: `message ${index} ${"x".repeat(396)}`,
    }));
    const messages = buildContext({ ...base, history, userText: "now", historyBudgetTokens: 300 });
    expect(messages.at(-1)).toEqual({ role: "user", content: "now" });
    const kept = messages.slice(1, -1).map((message) => String(message.content).slice(0, 10));
    expect(kept).toEqual(["message 8 ", "message 9 "]);
  });
});

describe("sanitizeModelMarkdown", () => {
  test("cuts media, links and active html but keeps safe formatting", () => {
    const text =
      'a ![x](http://e/i.png) [link](http://e) <script>alert(1)</script><u>under</u> <a href="x">t</a>';
    expect(sanitizeModelMarkdown(text)).toBe("a  link alert(1)<u>under</u> t");
  });
});
