import { describe, expect, test } from "bun:test";
import type { AiRole } from "@mosaic/api-client";
import { standInOf } from "./roles.ts";

const flags = {
  vision: false,
  search: false,
  pdf: false,
  audio: false,
  tools: null,
  reasoning: null,
  contextTokens: null,
};

const assigned = (role: AiRole["role"], vision = false): AiRole => ({
  role,
  shared: false,
  providerId: "11111111-1111-4111-8111-111111111111",
  providerName: "Acme AI",
  model: "acme-1",
  detected: flags,
  overrides: flags,
  effective: { ...flags, vision, tools: true },
  fallbacks: [],
  thinking: null,
  dailyLimit: null,
  prices: { inputPerM: null, cachedPerM: null, outputPerM: null, perMinute: null, currency: "USD" },
  listedPrices: null,
});

describe("a role without a model", () => {
  test("search is answered by the fast model, then by the main one", () => {
    expect(standInOf("search", [assigned("chat"), assigned("fast")])).toBe("fast");
    expect(standInOf("search", [assigned("chat")])).toBe("chat");
    expect(standInOf("search", [])).toBe("unset");
  });

  test("vision is not needed while the main model sees", () => {
    expect(standInOf("vision", [assigned("chat", true)])).toBe("unneeded");
    expect(standInOf("vision", [assigned("chat")])).toBe("unset");
  });
});
