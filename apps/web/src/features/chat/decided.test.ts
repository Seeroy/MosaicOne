import { describe, expect, test } from "bun:test";
import type { ToolActivity } from "@mosaic/api-client";
import { decidedCard } from "./decided.ts";

const call = (overrides: Partial<ToolActivity> = {}): ToolActivity => ({
  id: "c1",
  runId: "r1",
  name: "tasks_create",
  title: "New task: Call Acme",
  kind: "write",
  status: "ok",
  working: false,
  undoable: false,
  withoutCard: false,
  artifact: null,
  view: null,
  card: { preview: { kind: "summary", text: "Create «Call Acme»" }, answer: null, decidedAt: null },
  createdAt: new Date(0),
  ...overrides,
});

describe("a decided card in the history", () => {
  test("an approved write keeps what it did and a done mark", () => {
    expect(decidedCard(call())).toMatchObject({ outcome: "done", title: "New task: Call Acme" });
  });

  test("a memory write keeps its changes comparable, a deletion only until it ran", () => {
    expect(decidedCard(call({ name: "memory_write" }))).toMatchObject({ comparable: true });
    expect(decidedCard(call({ name: "memory_delete" }))).toMatchObject({ comparable: false });
    expect(decidedCard(call({ name: "memory_delete", status: "declined" }))).toMatchObject({
      comparable: true,
    });
    expect(decidedCard(call())).toMatchObject({ comparable: false });
  });

  test("a card still waiting and a call without a card leave nothing", () => {
    expect(decidedCard(call({ status: "pending" }))).toBeNull();
    expect(decidedCard(call({ card: null }))).toBeNull();
  });

  test("a question keeps what was asked and the answer", () => {
    const answered = decidedCard(
      call({
        kind: "ask",
        card: {
          preview: {
            kind: "question",
            question: "Which list?",
            options: ["Home", "Work"],
            multiple: false,
            allowCustom: false,
          },
          answer: "Work",
          decidedAt: null,
        },
      }),
    );
    expect(answered).toMatchObject({ question: "Which list?", answer: "Work" });
  });

  test("a plan counts its steps, a declined one says so", () => {
    const plan = decidedCard(
      call({
        kind: "plan",
        status: "declined",
        card: {
          preview: {
            kind: "plan",
            steps: [
              { text: "Read", action: "read", status: "pending" },
              { text: "Write", action: "write", status: "pending" },
            ],
          },
          answer: null,
          decidedAt: null,
        },
      }),
    );
    expect(plan).toMatchObject({ outcome: "declined", steps: 2 });
  });
});
