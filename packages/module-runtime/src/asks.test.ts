import { describe, expect, test } from "bun:test";
import { AskDeclarationsSchema, ManifestSchema } from "@mosaic/sdk";
import { checkAsks } from "./asks.ts";
import type { ToolInfo } from "./instance.ts";

const manifest = (extra: Record<string, unknown> = {}) =>
  ManifestSchema.parse({
    manifestVersion: 1,
    id: "acme.shop",
    slug: "shop",
    name: { ru: "Покупки", en: "Shopping" },
    version: "1.0.0",
    description: { ru: "Покупки", en: "Shopping" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "core", icon: "star" },
    engines: { mosaic: ">=0.0.0" },
    backend: { entry: "backend/index.js" },
    ...extra,
  });

const tool = (name: string, kind: ToolInfo["kind"]): ToolInfo => ({
  name,
  label: { ru: name, en: name },
  description: name,
  kind,
  reversible: false,
  lookup: false,
  sharesWrite: false,
  inputSchema: { type: "object", properties: {} },
});

const tools = [tool("shop.buy", "write"), tool("shop.list", "read")];

const offer = AskDeclarationsSchema.parse({
  followUps: [
    {
      id: "price",
      after: "shop.buy",
      offer: "acme.money/expense",
      question: { ru: "Записать цену?", en: "Record the price?" },
    },
  ],
});

const intake = (name: string) =>
  AskDeclarationsSchema.parse({
    intakes: [
      { id: "buy", tool: name, title: { ru: "a", en: "a" }, about: "a", fields: ["title"] },
    ],
  });

describe("what a module may declare to be asked about", () => {
  test("another module is offered only with a dependency and a permission", () => {
    expect(() => checkAsks(manifest(), offer, tools)).toThrow("dependencies");
    const optionalDependencies = { "acme.money": ">=1.0.0" };
    expect(() => checkAsks(manifest({ optionalDependencies }), offer, tools)).toThrow(
      "permissions.modules.call",
    );
    const allowed = manifest({
      optionalDependencies,
      permissions: { modules: { call: ["acme.money/expense"] } },
    });
    expect(() => checkAsks(allowed, offer, tools)).not.toThrow();
  });

  test("an intake is a write tool the module registers", () => {
    expect(() => checkAsks(manifest(), intake("shop.buy"), tools)).not.toThrow();
    expect(() => checkAsks(manifest(), intake("shop.list"), tools)).toThrow("write tools");
    expect(() => checkAsks(manifest(), intake("shop.gone"), tools)).toThrow("does not register");
  });

  test("a route or an entity may only count as a write tool of the module", () => {
    const none = AskDeclarationsSchema.parse({});
    expect(() => checkAsks(manifest(), none, tools, ["shop.buy", null])).not.toThrow();
    expect(() => checkAsks(manifest(), none, tools, ["shop.list"])).toThrow("write tools");
  });
});
