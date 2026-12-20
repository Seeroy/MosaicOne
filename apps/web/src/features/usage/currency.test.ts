import { describe, expect, test } from "bun:test";
import { amountIn, unitOf, unitSign } from "./currency.ts";

const amount = { rub: 90, usd: 1, billed: 40 };

describe("the currency of the spending screen", () => {
  test("picks the sum of the chosen currency", () => {
    expect(amountIn(amount, "RUB")).toBe(90);
    expect(amountIn(amount, "USD")).toBe(1);
    expect(amountIn(amount, "own:credits")).toBe(40);
  });

  test("asks for a unit only in a provider's own currency", () => {
    expect(unitOf("RUB")).toBeUndefined();
    expect(unitOf("own:credits")).toBe("credits");
    expect(unitSign("credits")).toBe("cr.");
    expect(unitSign("points")).toBe("points");
  });
});
