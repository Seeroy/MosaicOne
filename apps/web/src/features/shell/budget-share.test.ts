import { describe, expect, test } from "bun:test";
import { budgetShare } from "./budget-share.ts";

const spent = { today: { rub: 40 }, period: { rub: 300 } };

describe("budgetShare", () => {
  test("shows the limit closest to its end", () => {
    expect(budgetShare({ ...spent, dailyLimitRub: 50, periodLimitRub: 1000 })).toEqual({
      limit: "day",
      share: 0.8,
    });
    expect(budgetShare({ ...spent, dailyLimitRub: null, periodLimitRub: 600 })).toEqual({
      limit: "period",
      share: 0.5,
    });
  });

  test("is nothing without a limit", () => {
    expect(budgetShare({ ...spent, dailyLimitRub: null, periodLimitRub: null })).toBeNull();
  });
});
