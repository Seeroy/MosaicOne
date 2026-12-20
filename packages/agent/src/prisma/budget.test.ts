import { describe, expect, test } from "bun:test";
import type { UsageRecord } from "@mosaic/ai";
import { budgetCostOf } from "../spending-queries.ts";

const entry = (patch: Partial<UsageRecord>): UsageRecord => ({
  providerId: "p",
  model: "m",
  promptTokens: 0,
  cachedTokens: 0,
  completionTokens: 0,
  reasoningTokens: 0,
  costUsd: null,
  billed: null,
  billedUnit: null,
  costRub: null,
  ...patch,
});

describe("what a call counts against the budget of a run", () => {
  test("a known price is taken as it is, a free call included", () => {
    expect(budgetCostOf(entry({ costRub: 3.5, promptTokens: 1000 }))).toBe(3.5);
    expect(budgetCostOf(entry({ costRub: 0, promptTokens: 1000 }))).toBe(0);
  });

  test("an unknown price counts by tokens, and as a flat amount without them", () => {
    expect(budgetCostOf(entry({ promptTokens: 9000, completionTokens: 1000 }))).toBeCloseTo(2);
    expect(budgetCostOf(entry({}))).toBe(1);
  });
});
