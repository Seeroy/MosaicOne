import type { Prices } from "../cost.ts";

// USD per 1M tokens, 5 minute cache writes, read on 2026-12-04: https://platform.claude.com/docs/en/about-claude/pricing

const rates = (
  inputPerM: number,
  cacheWritePerM: number,
  cachedPerM: number,
  outputPerM: number,
): Prices => ({ inputPerM, cacheWritePerM, cachedPerM, outputPerM });

const FABLE_5_2 = rates(8, 10, 0.2, 40);
const FABLE_5_1 = rates(10, 12.5, 0.25, 50);
const FABLE_5 = rates(10, 12.5, 1, 50);
const OPUS = rates(5, 6.25, 0.5, 25);

const PRICES: ReadonlyMap<string, Prices> = new Map([
  ["claude-fable-5-2", FABLE_5_2],
  ["claude-mythos-5-2", FABLE_5_2],
  ["claude-fable-5-1", FABLE_5_1],
  ["claude-mythos-5-1", FABLE_5_1],
  ["claude-fable-5", FABLE_5],
  ["claude-mythos-5", FABLE_5],
  ["claude-opus-5-5", rates(4, 5, 0.2, 20)],
  ["claude-opus-5", OPUS],
  ["claude-opus-4-8", OPUS],
  ["claude-opus-4-7", OPUS],
  ["claude-opus-4-6", OPUS],
  ["claude-opus-4-5", OPUS],
  ["claude-sonnet-5-5", rates(2, 2.5, 0.1, 10)],
  ["claude-sonnet-5", rates(2, 2.5, 0.2, 10)],
  ["claude-sonnet-4-6", rates(3, 3.75, 0.3, 15)],
  [
    "claude-haiku-5-5",
    {
      ...rates(0.1, 0.125, 0.01, 0.5),
      longPrompt: { overTokens: 100_000, ...rates(0.5, 0.625, 0.05, 2.5) },
    },
  ],
  ["claude-haiku-4-5", rates(1, 1.25, 0.1, 5)],
]);

// only a dated snapshot of a listed model takes its price, never another name that starts the same way
export const anthropicPrices = (model: string): Prices | undefined =>
  PRICES.get(model.replace(/-\d{8}$/, ""));
