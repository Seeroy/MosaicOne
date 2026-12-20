import { describe, expect, test } from "bun:test";
import { diffChanges } from "./audit.ts";

describe("diffChanges", () => {
  test("lists only the fields that differ, sorted", () => {
    expect(diffChanges({ a: 1, b: "x", c: true }, { a: 1, b: "y", d: 2 })).toEqual([
      { field: "b", from: "x", to: "y" },
      { field: "c", from: true },
      { field: "d", to: 2 },
    ]);
  });

  test("a secret keeps the fact of the change and neither value", () => {
    const changes = diffChanges(
      { apiKey: "sk-old" },
      { apiKey: "sk-new" },
      { secrets: ["apiKey"] },
    );
    expect(changes).toEqual([{ field: "apiKey", secret: true }]);
    expect(JSON.stringify(changes)).not.toContain("sk-");
  });

  test("a long value is cut and an equal object is not a change", () => {
    const [change] = diffChanges({ text: "" }, { text: "x".repeat(900) });
    expect(String(change?.to).length).toBeLessThan(510);
    expect(diffChanges({ o: { a: 1 } }, { o: { a: 1 } })).toEqual([]);
  });
});
