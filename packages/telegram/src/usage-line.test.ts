import { describe, expect, test } from "bun:test";
import { splitMessage } from "./markdown.ts";
import type { RunSpend } from "./ports/usage.ts";
import { usageLine, withUsageLine } from "./usage-line.ts";

const spend = (change: Partial<RunSpend> = {}): RunSpend => ({
  models: ["model-a"],
  fallbackFrom: null,
  inputTokens: 12_345,
  cachedTokens: 3000,
  outputTokens: 678,
  reasoningTokens: 400,
  costRub: 0.42,
  costUsd: 0.0042,
  billed: {},
  billedMissing: false,
  tariff: null,
  ...change,
});

// the groups of digits and the currency are joined by no-break spaces
const line = (change: Partial<RunSpend> = {}, locale: "ru" | "en" = "ru"): string =>
  usageLine(spend(change), locale).replace(/[  ]/g, " ");

describe("the usage line", () => {
  test("names the model, the tokens and the price in roubles", () => {
    expect(line()).toBe(
      "🪙 model-a · 12 345 вх (3 000 из кэша) · 678 вых (400 на размышления) · 0,42 ₽",
    );
    expect(line({ cachedTokens: 0, reasoningTokens: 0 }, "en")).toStartWith(
      "🪙 model-a · 12,345 in · 678 out · ",
    );
  });

  test("falls back to dollars and says when nobody knows the price", () => {
    expect(line({ costRub: null })).toEndWith("· $0.00420");
    expect(line({ costRub: null, costUsd: null })).toEndWith("· цена неизвестна");
    expect(line({ costRub: 0.000001 })).toEndWith("· < 0,0001 ₽");
  });

  test("puts the provider's own unit first and admits a missing charge", () => {
    expect(line({ billed: { credits: 12.5 } })).toEndWith("· 12,5 кр. (0,42 ₽)");
    expect(line({ billed: { credits: 2 }, costRub: null, costUsd: null })).toEndWith("· 2 кр.");
    expect(line({ billed: { credits: 2 }, billedMissing: true })).toEndWith(
      "· 2 кр. (0,42 ₽), списание неполное",
    );
    expect(line({ billedMissing: true })).toEndWith("· провайдер не сообщил списание");
    expect(line({ billed: { RUB: 0.42 } })).toEndWith("· 0,42 ₽");
  });

  test("names the spare model, other models and the tariff", () => {
    expect(
      line({ models: ["model-b", "painter"], fallbackFrom: "model-a", tariff: "off-peak" }),
    ).toMatch(/^🪙 model-b \(запасная вместо model-a\) \+ painter · .+ · тариф вне пика$/);
  });

  test("says that usage is unknown when the provider reported nothing", () => {
    expect(
      line({
        models: [],
        inputTokens: 0,
        cachedTokens: 0,
        outputTokens: 0,
        reasoningTokens: 0,
        costRub: null,
        costUsd: null,
      }),
    ).toBe("🪙 расход неизвестен");
  });

  test("closes a code block left open and keeps a model name from restyling", () => {
    expect(withUsageLine("```ts\nconst a = 1", spend({ models: ["a*`b_c"] }), "ru")).toContain(
      "const a = 1\n```\n\n*🪙 ab_c · ",
    );
  });

  test("is never cut in two when a long answer is split", () => {
    const answer = withUsageLine("word ".repeat(20).trim(), spend(), "ru");
    const parts = splitMessage(answer, 120);
    expect(parts.at(-1)).toStartWith("*🪙");
    expect(parts.at(-1)).toEndWith("₽*");
  });
});
