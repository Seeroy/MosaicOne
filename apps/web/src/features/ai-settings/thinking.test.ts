import { describe, expect, test } from "bun:test";
import { fromChoice, thinkingChoices, toChoice } from "./thinking.ts";

describe("reasoning choices", () => {
  test("auto comes first, then what the provider offers", () => {
    expect(thinkingChoices(["off", "low", "medium", "high"], null)).toEqual([
      "auto",
      "off",
      "low",
      "medium",
      "high",
    ]);
  });

  test("a level kept from another provider stays visible so it can be changed", () => {
    expect(thinkingChoices(["off", "on"], "high")).toEqual(["auto", "off", "on", "high"]);
  });

  test("auto is stored as null", () => {
    expect(fromChoice("auto")).toBeNull();
    expect(toChoice(null)).toBe("auto");
    expect(toChoice("medium")).toBe("medium");
  });
});
