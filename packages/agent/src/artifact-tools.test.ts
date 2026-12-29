import { describe, expect, test } from "bun:test";
import { UsageMeter } from "@mosaic/ai";
import { artifactRefOf, createArtifactTools, READ_CHARS } from "./artifact-tools.ts";
import { undoToolCall } from "./confirm.ts";
import { coreToolHost } from "./core-tools.ts";
import { runLoop } from "./loop.ts";
import {
  MemoryArtifacts,
  MemoryAudit,
  MemoryEvents,
  MemoryPlans,
  memoryUsageSink,
  MemoryToolCalls,
  scriptedGateway,
  type ScriptedAnswer,
} from "./testing/memory.ts";

const context = { userId: "u1", locale: "en", timeZone: "UTC" };

const kit = (...answers: ScriptedAnswer[]) => {
  const store = new MemoryArtifacts();
  const tools = coreToolHost(createArtifactTools({ store }));
  const toolCalls = new MemoryToolCalls();
  const sink = new MemoryEvents();
  const audit = new MemoryAudit();
  const run = () =>
    runLoop({
      runId: "r1",
      gateway: scriptedGateway(...answers),
      tools,
      toolCalls,
      sink,
      audit,
      meter: new UsageMeter(memoryUsageSink(), { rubPerUsd: () => null }),
      context,
      messages: [{ role: "user", content: "go" }],
      signal: new AbortController().signal,
      plans: new MemoryPlans(),
      conversationId: "c1",
    });
  return { store, tools, toolCalls, sink, audit, run };
};

const created = async (store: MemoryArtifacts, content: string) =>
  store.create({ kind: "document", title: "Plan", content });

describe("artifact tools", () => {
  test("create and update are reversible writes, read and search are reads", () => {
    const specs = kit().tools.list();
    expect(specs.map((spec) => [spec.name, spec.kind, spec.reversible])).toEqual([
      ["artifact_create", "write", true],
      ["artifact_update", "write", true],
      ["artifact_read", "read", false],
      ["artifact_search", "read", false],
      ["artifact_edit", "write", true],
      ["artifact_delete", "destructive", false],
    ]);
  });

  test("create runs at once without a card, the event carries the artifact for the chat card", async () => {
    const k = kit(
      {
        toolCalls: [
          { name: "artifact_create", args: { kind: "html", title: "Page", content: "<p>hi</p>" } },
        ],
      },
      { content: "Made a page" },
    );
    const result = await k.run();
    expect(result.status).toBe("completed");
    expect(k.sink.ofType("tool.pending")).toEqual([]);
    expect(k.sink.ofType("tool.finished")[0]).toMatchObject({
      name: "artifact_create",
      ok: true,
      undoable: true,
      artifact: { title: "Page", kind: "html", version: 1 },
    });
    expect(k.audit.entries.map((entry) => entry.toolName)).toEqual(["artifact_create"]);
  });

  test("Undo of a create trashes the artifact, Undo of an update brings the old text back as a new version", async () => {
    const k = kit(
      {
        toolCalls: [
          { name: "artifact_create", args: { kind: "document", title: "A", content: "one" } },
        ],
      },
      { content: "ok" },
    );
    await k.run();
    const [first] = [...k.toolCalls.all.values()];
    const id = [...k.store.items.keys()][0] ?? "";
    await undoToolCall(
      { tools: k.tools, toolCalls: k.toolCalls, plans: new MemoryPlans() },
      first?.id ?? "",
      context,
    );
    expect(k.store.items.get(id)?.trashed).toBe(true);

    const second = kit(
      { toolCalls: [{ name: "artifact_update", args: { id, content: "two" } }] },
      { content: "ok" },
    );
    second.store.items.set(id, { kind: "document", title: "A", versions: ["one"], trashed: false });
    await second.run();
    expect(second.store.items.get(id)?.versions).toEqual(["one", "two"]);
    const update = [...second.toolCalls.all.values()][0];
    await undoToolCall(
      { tools: second.tools, toolCalls: second.toolCalls, plans: new MemoryPlans() },
      update?.id ?? "",
      context,
    );
    expect(second.store.items.get(id)?.versions).toEqual(["one", "two", "one"]);
  });

  test("an edit needs its text to occur exactly once, and says which edit failed", async () => {
    const k = kit();
    const ref = await created(k.store, "a b a");
    const run = (edits: Array<{ find: string; replace: string }>) =>
      k.tools.run("artifact_update", { id: ref.id, edits }, context);
    expect(await run([{ find: "a", replace: "z" }])).toMatchObject({
      error: expect.stringContaining("more than once"),
    });
    expect(await run([{ find: "q", replace: "z" }])).toMatchObject({
      error: expect.stringContaining("not in the artifact"),
    });
    expect(
      await run([
        { find: "b", replace: "c" },
        { find: "c", replace: "d" },
      ]),
    ).toMatchObject({
      artifact: { version: 2 },
    });
    expect(k.store.items.get(ref.id)?.versions.at(-1)).toBe("a d a");
  });

  test("an update is either content or edits, not both and not neither", () => {
    const k = kit();
    const id = "00000000-0000-4000-8000-000000000001";
    expect(() => k.tools.run("artifact_update", { id }, context)).toThrow();
    expect(() =>
      k.tools.run(
        "artifact_update",
        { id, content: "x", edits: [{ find: "a", replace: "b" }] },
        context,
      ),
    ).toThrow();
  });

  test("a long text is read in parts, the next offset is offered", async () => {
    const k = kit();
    const ref = await created(k.store, "x".repeat(READ_CHARS + 50));
    const first = await k.tools.run("artifact_read", { id: ref.id }, context);
    expect(first).toMatchObject({ nextOffset: READ_CHARS, totalChars: READ_CHARS + 50 });
    const rest = await k.tools.run("artifact_read", { id: ref.id, offset: READ_CHARS }, context);
    expect(rest).toMatchObject({ text: "x".repeat(50) });
    expect(rest).not.toHaveProperty("nextOffset");
  });

  test("a missing artifact is an error the model can read, not a crash", async () => {
    const k = kit();
    expect(
      await k.tools.run("artifact_read", { id: "00000000-0000-4000-8000-000000000009" }, context),
    ).toMatchObject({ error: expect.stringContaining("No artifact") });
  });

  test("search finds by title or text and can filter by kind", async () => {
    const k = kit();
    await created(k.store, "paint the kitchen");
    await k.store.create({ kind: "table", title: "Costs", content: "kitchen,100" });
    const all = await k.tools.run("artifact_search", { query: "kitchen" }, context);
    expect(all).toMatchObject({ matches: [{ title: "Plan" }, { title: "Costs" }] });
    const tables = await k.tools.run(
      "artifact_search",
      { query: "kitchen", kind: "table" },
      context,
    );
    expect(tables).toMatchObject({ matches: [{ title: "Costs" }] });
  });
});

describe("artifactRefOf", () => {
  const output = {
    artifact: {
      id: "00000000-0000-4000-8000-000000000001",
      title: "T",
      kind: "document",
      version: 2,
    },
  };
  test("reads a create or update result, live or as the stored JSON text", () => {
    expect(artifactRefOf("artifact_create", output)).toMatchObject({ title: "T", version: 2 });
    expect(artifactRefOf("artifact_update", JSON.stringify(output))).toMatchObject({ version: 2 });
  });
  test("ignores other tools, broken text and a kind the agent cannot write", () => {
    expect(artifactRefOf("artifact_read", output)).toBeNull();
    expect(artifactRefOf("artifact_create", "{not json")).toBeNull();
    expect(
      artifactRefOf("artifact_create", { artifact: { ...output.artifact, kind: "image" } }),
    ).toBeNull();
  });
  test("shows a file of any kind a module tool points at", () => {
    const report = { artifact: { ...output.artifact, kind: "pdf" } };
    expect(artifactRefOf("ping.report", report)).toMatchObject({ kind: "pdf" });
    expect(artifactRefOf("mcp_ping_report", report)).toBeNull();
  });
});

test("a file is renamed, tagged, found by its tag, and Undo brings the old name back", async () => {
  const store = new MemoryArtifacts();
  const tools = coreToolHost(createArtifactTools({ store }));
  const owner = { userId: "u", locale: "en", timeZone: "Europe/Moscow" };
  const { id } = await store.create({ kind: "document", title: "beat 1", content: "demo" });
  const input = { id, title: "Acme beat", tags: ["trap"] };
  const output = await tools.run("artifact_edit", input, owner);
  const found = await tools.run("artifact_search", { tag: "Trap" }, owner);
  expect(JSON.stringify(found)).toContain("Acme beat");
  await tools.undo("artifact_edit", input, owner, output);
  expect(await store.labels(id)).toEqual({ title: "beat 1", tags: [] });
  expect(() => tools.run("artifact_search", { limit: 5 }, owner)).toThrow();
});
