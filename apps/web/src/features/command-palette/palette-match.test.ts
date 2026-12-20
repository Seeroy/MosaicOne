import { describe, expect, test } from "bun:test";
import { matchesItem, namedFirst } from "./palette-match.ts";

const keys = { label: "Settings · API keys", words: "tokens endpoint" };
const sessions = { label: "Settings · Account · Sessions", words: "devices" };

describe("what the palette finds by name", () => {
  test("words come in any order, from the label and the other names", () => {
    expect(matchesItem(keys, "keys settings")).toBe(true);
    expect(matchesItem(keys, "API Token")).toBe(true);
    expect(matchesItem(keys, "api devices")).toBe(false);
  });

  test("an item without other names is found by its label", () => {
    expect(matchesItem({ label: "Calendar" }, "cal")).toBe(true);
  });

  test("the name goes before the other names", () => {
    const found = namedFirst([{ label: "Costs" }, sessions], " sessions ");
    expect(found.map((item) => item.label)).toEqual([sessions.label, "Costs"]);
  });
});
