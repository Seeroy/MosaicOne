import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { answerQuestion, decideToolCall, undoToolCall } from "./confirm.ts";
import { controlToolHost } from "./control-tools.ts";
import { compositeToolHost, coreToolHost, filterToolHost } from "./core-tools.ts";
import { runLoop } from "./loop.ts";
import { createMemoryTools, memoryPromptBlock } from "./memory-tools.ts";
import { type Plan, planNeedsApproval, validateAnswer } from "./plan.ts";
import { runAgent } from "./runner.ts";
import {
  fakeToolHost,
  MemoryAudit,
  MemoryConversation,
  MemoryEvents,
  MemoryFiles,
  MemoryPlans,
  MemoryRuns,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
  type ScriptedAnswer,
} from "./testing/memory.ts";

const context = { userId: "u1", locale: "ru", timeZone: "Europe/Moscow" };
const step = (
  text: string,
  action: "read" | "write" | "delete" = "read",
  status: "pending" | "in_progress" | "done" | "skipped" = "pending",
) => ({ text, action, status });
const writes = (count: number): Plan => ({
  steps: Array.from({ length: count }, (_, index) => step(`write ${index}`, "write")),
});

const kit = (...answers: ScriptedAnswer[]) => {
  const files = new MemoryFiles();
  const plans = new MemoryPlans();
  const toolCalls = new MemoryToolCalls();
  const sink = new MemoryEvents();
  const audit = new MemoryAudit();
  const moduleTool = {
    name: "ping.record",
    label: { ru: "ping.record", en: "ping.record" },
    description: "Store",
    kind: "write" as const,
    reversible: false,
    inputSchema: { type: "object", properties: {} },
    preview: () => ({ kind: "summary" as const, text: "Store" }),
  };
  const modules = fakeToolHost([moduleTool]);
  const tools = compositeToolHost([
    controlToolHost,
    coreToolHost(createMemoryTools({ store: files, runId: "r1" })),
    modules,
  ]);
  const gateway = scriptedGateway(...answers);
  const meter = new UsageMeter(memoryUsageSink(), { rubPerUsd: () => null });
  const run = (overrides: Partial<Parameters<typeof runLoop>[0]> = {}) =>
    runLoop({
      runId: "r1",
      gateway,
      tools,
      toolCalls,
      sink,
      audit,
      meter,
      context,
      messages: [{ role: "user", content: "go" }],
      signal: new AbortController().signal,
      plans,
      conversationId: "c1",
      ...overrides,
    });
  return {
    files,
    plans,
    toolCalls,
    sink,
    audit,
    modules,
    tools,
    gateway,
    meter,
    run,
    deps: { tools, toolCalls, plans, audit },
  };
};

describe("plan approval rules", () => {
  test("a small plan runs without asking", () => {
    expect(planNeedsApproval(null, writes(3), "soft")).toBe(false);
  });
  test("a plan that deletes, or writes more than five times, asks", () => {
    expect(planNeedsApproval(null, { steps: [step("remove old", "delete")] }, "soft")).toBe(true);
    expect(planNeedsApproval(null, writes(6), "soft")).toBe(true);
    expect(planNeedsApproval(null, writes(5), "soft")).toBe(false);
  });
  test("always mode asks for every new plan", () => {
    expect(planNeedsApproval(null, writes(1), "always")).toBe(true);
  });
  test("a status change of an approved plan never asks, an edited text does", () => {
    const approved: Plan = { steps: [step("a", "delete"), step("b")] };
    const progressed: Plan = {
      steps: [step("a", "delete", "done"), step("b", "read", "in_progress")],
    };
    expect(planNeedsApproval(approved, progressed, "always")).toBe(false);
    expect(
      planNeedsApproval(approved, { steps: [step("a changed", "delete"), step("b")] }, "soft"),
    ).toBe(true);
  });
});

const plan = (steps: unknown) => ({ toolCalls: [{ name: "update_plan", args: { steps } }] });

describe("update_plan in the loop", () => {
  test("a small plan is stored and shown as a live checklist, the run goes on", async () => {
    const k = kit(plan([step("look"), step("do", "write")]), { content: "Planned" });
    const result = await k.run();
    expect(result.status).toBe("completed");
    expect(k.plans.plan?.steps).toHaveLength(2);
    expect(k.sink.ofType("plan.updated")[0]?.steps[0]?.text).toBe("look");
  });

  test("a plan with a deletion waits: a card, the run ends awaiting, and writes of the same step are held", async () => {
    const k = kit(
      {
        toolCalls: [
          { name: "ping__record", args: {} },
          {
            name: "update_plan",
            args: { steps: [step("remove old", "delete"), step("note", "write")] },
          },
        ],
      },
      { content: "Waiting for your approval" },
    );
    const result = await k.run();
    expect(result.status).toBe("awaiting_confirmation");
    expect(k.plans.plan).toBeNull();
    expect(k.sink.ofType("tool.pending")[0]).toMatchObject({
      kind: "plan",
      preview: { kind: "plan" },
    });
    // the plan call runs first, so the write listed before it is held, not turned into a card
    expect(k.modules.ran).toEqual([]);
    expect([...k.toolCalls.all.values()].filter((call) => call.kind === "write")).toEqual([]);
    const toolAnswers = k.gateway.requests[1]?.messages
      .filter((message) => message.role === "tool")
      .map((message) => String(message.content));
    expect(toolAnswers?.[0]).toContain("not_executed");
    expect(toolAnswers?.[1]).toContain("pending_confirmation");
  });

  test("approving stores the plan and hands the run a continuation; declining asks what to change", async () => {
    const k = kit(plan([step("remove old", "delete")]), { content: "wait" });
    const result = await k.run();
    const id = result.pending[0]?.id ?? "";
    const approved = await decideToolCall(k.deps, id, true, context);
    expect(k.plans.plan?.steps[0]?.text).toBe("remove old");
    expect(approved.continuation).toContain("approved the plan");

    const k2 = kit(plan([step("remove old", "delete")]), { content: "wait" });
    const second = await k2.run();
    const declined = await decideToolCall(k2.deps, second.pending[0]?.id ?? "", false, context);
    expect(k2.plans.plan).toBeNull();
    expect(declined.continuation).toContain("declined the plan");
  });

  test("moving statuses of the stored plan needs no approval, and a finished plan is cleared", async () => {
    const k = kit(plan([step("a", "delete", "done"), step("b", "read", "done")]), {
      content: "done",
    });
    k.plans.plan = { steps: [step("a", "delete"), step("b")] };
    const result = await k.run();
    expect(result.status).toBe("completed");
    expect(k.plans.plan).toBeNull();
  });

  test("bad steps go back to the model as an error", async () => {
    const k = kit(plan([step("x".repeat(400))]), { content: "retry" });
    await k.run();
    expect(String(k.gateway.requests[1]?.messages.at(-1)?.content)).toContain("error");
  });
});

const ask = (args: Record<string, unknown>) => ({ toolCalls: [{ name: "ask_user", args }] });

describe("ask_user", () => {
  const question = { question: "Which day?", options: ["Tuesday", "Thursday"] };

  test("shows a question card, ends the run awaiting and tells the model to stop", async () => {
    const k = kit(ask(question), { content: "I asked" });
    const result = await k.run();
    expect(result.status).toBe("awaiting_confirmation");
    expect(k.sink.ofType("tool.pending")[0]).toMatchObject({
      kind: "ask",
      preview: { kind: "question", options: ["Tuesday", "Thursday"] },
    });
    expect(String(k.gateway.requests[1]?.messages.at(-1)?.content)).toContain("do not ask again");
  });

  test("the answer is checked against the offered options", async () => {
    const k = kit(ask(question), { content: "wait" });
    const id = (await k.run()).pending[0]?.id ?? "";
    await expect(answerQuestion(k.deps, id, { choices: ["Friday"] })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    await expect(answerQuestion(k.deps, id, { text: "whenever" })).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    const decision = await answerQuestion(k.deps, id, { choices: ["Thursday"] });
    expect(decision.record).toMatchObject({ status: "ok", output: { answer: "Thursday" } });
    expect(decision.continuation).toContain("Which day?");
    expect(decision.continuation).toContain("Thursday");
  });

  test("validateAnswer handles single, multiple and custom answers", () => {
    const base = { question: "q", options: ["a", "b", "c"], multiple: false, allowCustom: false };
    expect(validateAnswer(base, { choices: ["a", "b"] })).toBeNull();
    expect(validateAnswer({ ...base, multiple: true }, { choices: ["a", "b"] })).toBe("a, b");
    expect(validateAnswer({ ...base, allowCustom: true }, { text: "other" })).toBe("other");
    expect(validateAnswer(base, {})).toBeNull();
  });

  test("an answered question cannot be answered twice", async () => {
    const k = kit(ask(question), { content: "wait" });
    const id = (await k.run()).pending[0]?.id ?? "";
    await answerQuestion(k.deps, id, { choices: ["Tuesday"] });
    await expect(answerQuestion(k.deps, id, { choices: ["Thursday"] })).rejects.toMatchObject({
      code: "TOOL_CALL_NOT_PENDING",
    });
  });

  test("skipping lets the agent decide on its own", async () => {
    const k = kit(ask(question), { content: "wait" });
    const id = (await k.run()).pending[0]?.id ?? "";
    const skipped = await decideToolCall(k.deps, id, false, context);
    expect(skipped.record.status).toBe("declined");
    expect(skipped.continuation).toContain("skipped");
  });
});

const call = (name: string, args: Record<string, unknown>) => ({ toolCalls: [{ name, args }] });

describe("memory tools", () => {
  test("create makes a file at once and Undo removes it again", async () => {
    const k = kit(
      call("memory_create", {
        path: "about-me.md",
        content: "# Me\nAlex, Moscow",
        alwaysInContext: true,
      }),
      { content: "Remembered" },
    );
    await k.run();
    expect(k.files.files.get("about-me.md")).toMatchObject({
      content: "# Me\nAlex, Moscow",
      always: true,
    });
    const record = [...k.toolCalls.all.values()][0];
    expect(record).toMatchObject({ status: "ok", reversible: true });
    await undoToolCall(k.deps, record?.id ?? "", context);
    expect(await k.files.read("about-me.md")).toBeNull();
  });

  test("write replaces the text and Undo brings the old text back", async () => {
    const k = kit(call("memory_write", { path: "routines.md", content: "Gym on Wednesday" }), {
      content: "Fixed",
    });
    await k.files.write("routines.md", "Gym on Tuesday", { source: "owner" });
    await k.run();
    expect((await k.files.read("routines.md"))?.content).toBe("Gym on Wednesday");
    const record = [...k.toolCalls.all.values()][0];
    await undoToolCall(k.deps, record?.id ?? "", context);
    expect((await k.files.read("routines.md"))?.content).toBe("Gym on Tuesday");
  });

  test("writing to a file that does not exist, and creating one that does, are errors the model can fix", async () => {
    const k = kit(call("memory_write", { path: "nope.md", content: "x" }), { content: "ok" });
    await k.run();
    expect(String(k.gateway.requests[1]?.messages.at(-1)?.content)).toContain("memory_create");
    const k2 = kit(call("memory_create", { path: "a.md", content: "x" }), { content: "ok" });
    await k2.files.write("a.md", "old", { source: "owner" });
    await k2.run();
    expect(String(k2.gateway.requests[1]?.messages.at(-1)?.content)).toContain("memory_write");
  });

  test("a bad path is refused before anything is written", async () => {
    const k = kit(call("memory_create", { path: "../etc/passwd", content: "x" }), {
      content: "ok",
    });
    await k.run();
    expect(k.files.files.size).toBe(0);
    expect(String(k.gateway.requests[1]?.messages.at(-1)?.content)).toContain("error");
  });

  test("delete is always a card with the file named in it", async () => {
    const k = kit(call("memory_delete", { path: "old.md" }), { content: "Confirm" });
    await k.files.write("old.md", "stale notes", { source: "owner" });
    const result = await k.run();
    expect(result.status).toBe("awaiting_confirmation");
    expect(k.sink.ofType("tool.pending")[0]?.preview).toMatchObject({
      kind: "summary",
      text: expect.stringContaining("old.md"),
    });
    expect(await k.files.read("old.md")).not.toBeNull();
    await decideToolCall(k.deps, result.pending[0]?.id ?? "", true, context);
    expect(await k.files.read("old.md")).toBeNull();
  });

  test("read and search work, and the prompt block carries always-files and a table of contents", async () => {
    const k = kit({ content: "x" });
    await k.files.write("about-me.md", "Alex lives in Moscow", {
      source: "owner",
      alwaysInContext: true,
    });
    await k.files.write("people.md", "# People\nSam is a friend", { source: "owner" });
    expect(await k.tools.run("memory_search", { query: "friend" }, context)).toMatchObject({
      matches: [{ path: "people.md" }],
    });
    const block = memoryPromptBlock(await k.files.forPrompt(12_000));
    expect(block).toContain("### about-me.md");
    expect(block).toContain("Alex lives in Moscow");
    expect(block).toContain("- people.md: # People");
    expect(memoryPromptBlock({ always: [], toc: [] })).toContain("Memory: empty");
  });
});

const spec = (name: string) => ({
  name,
  label: { ru: name, en: name },
  description: name,
  kind: "read" as const,
  reversible: false,
  inputSchema: {},
});

describe("guides of modules", () => {
  const host = {
    list: () => [spec("notes.search"), spec("memory_list")],
    find: () => undefined,
    run: async () => null,
    preview: async () => null,
    undo: async () => null,
    skills: () => [{ slug: "notes", text: "Look a note up before changing it" }],
  };

  test("composite hosts gather them; a chat without the module's tools does not get its guide", () => {
    expect(compositeToolHost([host]).skills?.()).toHaveLength(1);
    expect(filterToolHost(host, () => true).skills?.()).toHaveLength(1);
    expect(filterToolHost(host, (item) => !item.name.includes(".")).skills?.()).toEqual([]);
  });
});

async function toolNames(mode: "hub" | "memory" | "clean"): Promise<string[]> {
  const k = kit({ content: "hi" });
  const runs = new MemoryRuns();
  await runAgent(
    {
      gateway: k.gateway,
      tools: k.tools,
      toolCalls: k.toolCalls,
      conversations: new MemoryConversation(),
      runs,
      sink: k.sink,
      meter: k.meter,
      plans: k.plans,
      memory: k.files,
    },
    {
      runId: "r1",
      conversationId: "c1",
      triggerMessageId: "m",
      userText: "hi",
      context,
      mode,
      signal: new AbortController().signal,
    },
  );
  const names =
    k.gateway.requests[0]?.tools?.map((tool) =>
      tool.type === "function" ? tool.function.name : "",
    ) ?? [];
  return names.toSorted();
}

describe("modes decide which tools a chat has", () => {
  test("the hub has everything, memory has the core's tools, clean has none", async () => {
    expect(await toolNames("hub")).toContain("ping__record");
    const memoryMode = await toolNames("memory");
    expect(memoryMode).toContain("memory_write");
    expect(memoryMode).toContain("update_plan");
    expect(memoryMode).not.toContain("ping__record");
    expect(await toolNames("clean")).toEqual([]);
  });
});
