import { describe, expect, test } from "bun:test";
import { blankDraft, changesOf, estimateOf, stepsOf } from "./task-draft.ts";

describe("the draft of a task", () => {
  test("sends only what was changed", () => {
    const base = blankDraft("2026-12-03");
    expect(changesOf(base, { ...base, title: " Buy a filter ", dueOn: null })).toEqual({
      title: "Buy a filter",
      dueOn: null,
    });
    expect(changesOf(base, base)).toEqual({});
  });

  test("reads an estimate or refuses it", () => {
    expect(estimateOf("")).toBeNull();
    expect(estimateOf("25")).toBe(25);
    expect(estimateOf("0")).toBeUndefined();
    expect(estimateOf("1.5")).toBeUndefined();
    expect(estimateOf("2000")).toBeUndefined();
  });

  test("takes one step a line", () => {
    expect(stepsOf("measure\n\n  buy  \n")).toEqual(["measure", "buy"]);
  });
});
