import { describe, expect, test } from "bun:test";
import {
  type ChatAction,
  chatReducer,
  isRunning,
  type LiveRun,
  changesMemory,
} from "./chat-state.ts";
import { AgentEventSchema, type AgentEventView } from "./events.ts";

const run = (events: AgentEventView[]): LiveRun | null =>
  events.reduce<LiveRun | null>(
    (state, event) => chatReducer(state, { type: "event", event } satisfies ChatAction),
    chatReducer(null, { type: "start", runId: "r1" }),
  );

const attach = (state: LiveRun | null) => chatReducer(state, { type: "attach", runId: "r2" });

describe("chatReducer", () => {
  test("streams the text as a whole, not as pieces", () => {
    const state = run([
      { type: "run.started" },
      { type: "text", text: "Hel" },
      { type: "text", text: "Hello" },
    ]);
    expect(state).toMatchObject({ phase: "streaming", text: "Hello" });
    expect(isRunning(state)).toBe(true);
  });

  test("a tool line runs, then ends with undo data", () => {
    const state = run([
      { type: "tool.started", callId: "c1", name: "memory_write", title: "memory_write" },
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: "t1",
        name: "memory_write",
        title: "memory_write",
        ok: true,
        undoable: true,
      },
    ]);
    expect(state?.tools).toEqual([
      {
        callId: "c1",
        name: "memory_write",
        title: "memory_write",
        status: "ok",
        undoable: true,
        toolCallId: "t1",
        undone: false,
        withoutCard: false,
        artifact: null,
        view: null,
      },
    ]);
  });

  test("a finished call that returned a UI schema keeps it, so the line becomes that view", () => {
    const view = { type: "card" as const, title: "Today", sub: "2 tasks" };
    const state = run([
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: "t1",
        name: "tasks.today",
        title: "tasks.today",
        ok: true,
        undoable: false,
        view,
      },
    ]);
    expect(state?.tools[0]?.view).toEqual(view);
  });

  test("an event with a malformed view is rejected, not drawn", () => {
    const bad = AgentEventSchema.safeParse({
      type: "tool.finished",
      callId: "c1",
      toolCallId: null,
      name: "x",
      title: "x",
      ok: true,
      undoable: false,
      view: { type: "card" },
    });
    expect(bad.success).toBe(false);
    const good = AgentEventSchema.safeParse({
      type: "tool.pending",
      step: 1,
      toolCallId: "t1",
      callId: "c1",
      name: "notes.create",
      title: "notes.create",
      kind: "write",
      preview: { kind: "view", node: { type: "card", title: "Draft" } },
    });
    expect(good.success).toBe(true);
  });

  test("a finished artifact call carries the artifact, so its line becomes a card", () => {
    const artifact = { id: "a1", title: "Plan", kind: "document" as const, version: 2 };
    const state = run([
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: "t1",
        name: "artifact_update",
        title: "artifact_update",
        ok: true,
        undoable: true,
        artifact,
      },
    ]);
    expect(state?.tools[0]?.artifact).toEqual(artifact);
  });

  test("a pending card replaces the running line of the same call", () => {
    const state = run([
      { type: "tool.started", callId: "c1", name: "ping.record", title: "ping.record" },
      {
        type: "tool.pending",
        step: 1,
        toolCallId: "t1",
        callId: "c1",
        name: "ping.record",
        title: "ping.record",
        kind: "write",
        preview: { kind: "summary", text: "Store" },
      },
    ]);
    expect(state?.tools).toEqual([]);
    expect(state?.cards).toHaveLength(1);
  });

  test("the same card arriving twice (a resumed stream) is kept once", () => {
    const pending: AgentEventView = {
      type: "tool.pending",
      step: 1,
      toolCallId: "t1",
      callId: "c1",
      name: "x",
      title: "x",
      kind: "destructive",
      preview: null,
    };
    expect(run([pending, pending])?.cards).toHaveLength(1);
  });

  test("a read in a pending event is not a card", () => {
    expect(
      run([
        {
          type: "tool.pending",
          step: 1,
          toolCallId: "t1",
          callId: "c1",
          name: "x",
          title: "x",
          kind: "read",
          preview: null,
        },
      ])?.cards,
    ).toEqual([]);
  });

  test("finishing keeps the streamed text when the final text is empty, and carries a typed error", () => {
    const failed = run([
      { type: "text", text: "Partial" },
      {
        type: "run.finished",
        status: "failed",
        messageText: "",
        error: { code: "AI_PROVIDER_QUOTA" },
      },
    ]);
    expect(failed).toMatchObject({
      phase: "finished",
      text: "Partial",
      finalStatus: "failed",
      error: { code: "AI_PROVIDER_QUOTA" },
    });
    expect(isRunning(failed)).toBe(false);
  });

  test("the final text replaces what streamed", () => {
    expect(
      run([
        { type: "text", text: "Draft" },
        { type: "run.finished", status: "completed", messageText: "Final" },
      ])?.text,
    ).toBe("Final");
  });

  test("a plan and usage are remembered; undo marks the line", () => {
    let state = run([
      { type: "plan.updated", steps: [{ text: "a", action: "read", status: "done" }] },
      {
        type: "usage",
        totals: { promptTokens: 10, completionTokens: 5, costUsd: null, costRub: null },
      },
      {
        type: "tool.finished",
        callId: "c1",
        toolCallId: "t1",
        name: "memory_create",
        title: "memory_create",
        ok: true,
        undoable: true,
      },
    ]);
    expect(state?.plan).toHaveLength(1);
    expect(state?.usage?.costUsd).toBeNull();
    state = chatReducer(state, { type: "undone", toolCallId: "t1" });
    expect(state?.tools[0]).toMatchObject({ undone: true, undoable: false });
  });

  test("a retry is shown until the request goes again or the run ends", () => {
    const retry = {
      attempt: 1,
      maxAttempts: 3,
      code: "AI_TIMEOUT",
      retryAt: "2026-05-01T10:00:05.000Z",
      waitMs: 5000,
    };
    const waiting: AgentEventView[] = [{ type: "model.retry", ...retry }];
    expect(run(waiting)?.retry).toEqual(retry);
    expect(run([...waiting, { type: "model.resumed" }])?.retry).toBeNull();
    expect(
      run([...waiting, { type: "run.finished", status: "stopped", messageText: "" }])?.retry,
    ).toBeNull();
  });

  test("a run found going is followed unless one is followed already", () => {
    expect(attach(null)?.runId).toBe("r2");
    expect(attach(run([{ type: "run.started" }]))?.runId).toBe("r1");
    const ended = run([{ type: "run.finished", status: "completed", messageText: "ok" }]);
    expect(attach(ended)?.runId).toBe("r2");
  });

  test("events with no run going are ignored", () => {
    expect(chatReducer(null, { type: "event", event: { type: "text", text: "x" } })).toBeNull();
  });
});

describe("changesMemory", () => {
  test("only the writes of memory carry its mark", () => {
    expect(changesMemory("memory_write")).toBe(true);
    expect(changesMemory("memory_create")).toBe(true);
    expect(changesMemory("ping.echo")).toBe(false);
  });
});
