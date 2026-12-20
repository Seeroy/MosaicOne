import { describe, expect, test } from "bun:test";
import { buildRule, parseRule } from "./repeat";

describe("repeat", () => {
  test("a preset and its end become a rule and read back", () => {
    expect(buildRule({ preset: "none", end: { kind: "never" }, raw: null })).toBeNull();
    expect(buildRule({ preset: "daily", end: { kind: "count", count: 5 }, raw: null })).toBe(
      "FREQ=DAILY;COUNT=5",
    );
    expect(
      buildRule({ preset: "weekly", end: { kind: "until", date: "2026-12-31" }, raw: null }),
    ).toBe("FREQ=WEEKLY;UNTIL=20261231");
    expect(parseRule("FREQ=WEEKLY;INTERVAL=2;COUNT=4")).toMatchObject({
      preset: "biweekly",
      end: { kind: "count", count: 4 },
    });
    expect(parseRule("FREQ=WEEKLY;BYDAY=FR,MO,TU,WE,TH")).toMatchObject({ preset: "weekdays" });
    expect(parseRule("RRULE:FREQ=MONTHLY;UNTIL=20270101")).toMatchObject({
      preset: "monthly",
      end: { kind: "until", date: "2027-01-01" },
    });
  });

  test("a rule without a preset is kept as it came, so saving the title does not rewrite it", () => {
    const parsed = parseRule("FREQ=WEEKLY;BYDAY=MO,FR");
    expect(parsed.preset).toBe("custom");
    expect(buildRule(parsed)).toBe("FREQ=WEEKLY;BYDAY=MO,FR");
  });
});
