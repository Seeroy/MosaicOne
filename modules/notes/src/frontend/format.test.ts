import { describe, expect, test } from "bun:test";
import { applyFormat } from "./format.ts";

describe("the toolbar of a note", () => {
  test("wraps the selection and keeps it selected", () => {
    const next = applyFormat({ text: "buy oak wood", start: 4, end: 7 }, "bold");
    expect(next.text).toBe("buy **oak** wood");
    expect(next.text.slice(next.start, next.end)).toBe("oak");
  });

  test("marks every line the selection touches", () => {
    const next = applyFormat({ text: "intro\noak\npine", start: 8, end: 14 }, "list");
    expect(next.text).toBe("intro\n- oak\n- pine");
  });

  test("starts a task item on an empty note", () => {
    expect(applyFormat({ text: "", start: 0, end: 0 }, "check").text).toBe("- [ ] ");
  });

  test("fences several lines and quotes one word as inline code", () => {
    expect(applyFormat({ text: "a\nb", start: 0, end: 3 }, "code").text).toBe("```\na\nb\n```");
    expect(applyFormat({ text: "run it", start: 0, end: 3 }, "code").text).toBe("`run` it");
  });
});
