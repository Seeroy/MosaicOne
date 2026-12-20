import { describe, expect, test } from "bun:test";
import type { AiRole } from "@mosaic/api-client";
import { editsSince, pickModel, readable, toRoleBody, toRoleForm } from "./role-form.ts";

const flags = {
  vision: false,
  search: false,
  pdf: false,
  audio: false,
  tools: null,
  reasoning: null,
  contextTokens: null,
};

const role: AiRole = {
  role: "chat",
  shared: false,
  providerId: "11111111-1111-4111-8111-111111111111",
  providerName: "Acme AI",
  model: "acme-1",
  detected: flags,
  overrides: flags,
  effective: { ...flags, tools: true },
  fallbacks: [],
  thinking: null,
  dailyLimit: null,
  prices: { inputPerM: null, cachedPerM: null, outputPerM: null, perMinute: null, currency: "USD" },
  listedPrices: null,
};

describe("the form of a role", () => {
  test("an answer undoes nothing edited after it was asked for", () => {
    const spares = [{ providerId: role.providerId, model: "acme-2" }];
    const sent = { thinking: "low", windowText: "64000" } as const;
    const edits = { ...sent, windowText: "6400", spares };
    expect(editsSince(edits, sent)).toEqual({ windowText: "6400", spares });
    expect(editsSince(sent, sent)).toEqual({});
  });

  test("a number that cannot be saved is left out", () => {
    const typed = { windowText: "128k", dailyLimit: "5", thinking: "low" } as const;
    expect(readable(typed)).toEqual({ dailyLimit: "5", thinking: "low" });
    expect(readable({ windowText: "500", dailyLimit: "" })).toEqual({ dailyLimit: "" });
  });

  test("another model starts without what was said about the one before", () => {
    const spare = { providerId: role.providerId, model: "acme-2" };
    const set: AiRole = {
      ...role,
      overrides: { ...flags, contextTokens: 128_000 },
      fallbacks: [{ ...role, ...spare }],
    };
    const picked = pickModel(toRoleForm(set), set, spare);
    expect(picked).toMatchObject({ choice: spare, spares: [], windowText: "" });
    expect(pickModel(toRoleForm(set), set, toRoleForm(set).choice).windowText).toBe("128000");
  });

  test("a model of the administrator is sent without its settings", () => {
    expect(toRoleBody("chat", toRoleForm(role), true)).toEqual({
      providerId: role.providerId,
      model: role.model,
    });
    expect(toRoleBody("chat", toRoleForm(undefined), false)).toBeNull();
  });
});
