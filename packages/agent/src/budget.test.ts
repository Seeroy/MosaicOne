import { describe, expect, test } from "bun:test";
import { budgetWindows, forecast } from "./budget.ts";

describe("budgetWindows", () => {
  test("the calendar month and the day follow the wall clock of the owner", () => {
    // 22:30 on 31 Dec UTC is already 1 Jan in Moscow
    const windows = budgetWindows("month", "Europe/Moscow", new Date("2026-12-31T22:30:00Z"));
    expect(windows.dayStart.toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(windows.periodStart.toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(windows.periodEnd.toISOString()).toBe("2027-01-31T21:00:00.000Z");
  });

  test("a rolling period is the last thirty days", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const windows = budgetWindows("rolling30", "Europe/Moscow", now);
    expect(windows.periodEnd).toEqual(now);
    expect(now.getTime() - windows.periodStart.getTime()).toBe(30 * 24 * 60 * 60 * 1000);
  });
});

describe("forecast", () => {
  const windows = {
    periodStart: new Date("2026-12-01T00:00:00Z"),
    periodEnd: new Date("2026-12-31T00:00:00Z"),
  };

  test("extends the pace to the end of the period and says when a limit runs out", () => {
    const now = new Date("2026-12-11T00:00:00Z");
    const result = forecast(100, windows, now, 200);
    expect(result.rub).toBeCloseTo(300);
    expect(result.exhaustedAt?.toISOString()).toBe("2026-12-21T00:00:00.000Z");
  });

  test("says nothing in the first hours, with no spending, or when the limit holds", () => {
    expect(forecast(5, windows, new Date("2026-12-01T01:00:00Z"), null).rub).toBeNull();
    expect(forecast(0, windows, new Date("2026-12-11T00:00:00Z"), null).rub).toBeNull();
    expect(forecast(100, windows, new Date("2026-12-11T00:00:00Z"), 1000).exhaustedAt).toBeNull();
  });
});
