import { describe, expect, test } from "bun:test";
import { ANY_PERIOD, periodBounds, spanFrom } from "./artifact-period.ts";

describe("periodBounds", () => {
  test("any period has no bounds", () => {
    expect(periodBounds(ANY_PERIOD)).toEqual({});
  });

  test("a span starts that many days before the given instant", () => {
    const now = new Date("2030-03-10T12:00:00Z");
    expect(periodBounds(spanFrom("week", now))).toEqual({ from: new Date("2030-03-03T12:00:00Z") });
  });

  test("a custom period takes both local days in full, and an empty side is open", () => {
    const both = periodBounds({ kind: "custom", from: "2030-03-01", to: "2030-03-02" });
    expect(both.from).toEqual(new Date(2030, 2, 1, 0, 0, 0, 0));
    expect(both.to).toEqual(new Date(2030, 2, 2, 23, 59, 59, 999));
    expect(periodBounds({ kind: "custom", from: "", to: "" })).toEqual({});
  });
});
