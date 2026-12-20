import { describe, expect, test } from "bun:test";
import { moveRange } from "./date-range.ts";

describe("date range", () => {
  const range = { from: "2026-03-01", to: "2026-03-10" };

  test("a side moves alone while the range holds, an open side is allowed", () => {
    expect(moveRange(range, "to", "2026-03-20")).toEqual({ ...range, to: "2026-03-20" });
    expect(moveRange(range, "from", "")).toEqual({ ...range, from: "" });
  });

  test("a start after the end takes the end along, and the other way round", () => {
    expect(moveRange(range, "from", "2026-04-02")).toEqual({
      from: "2026-04-02",
      to: "2026-04-02",
    });
    expect(moveRange(range, "to", "2026-02-02")).toEqual({ from: "2026-02-02", to: "2026-02-02" });
  });
});
