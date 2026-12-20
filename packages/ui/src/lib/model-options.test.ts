import { describe, expect, test } from "bun:test";
import { groupsFor, matchesModel } from "./model-options.ts";

const GROUPS = [
  { providerId: "p1", label: "Acme AI", models: [{ id: "acme-large" }, { id: "acme-mini" }] },
  { providerId: "p2", label: "Local", models: [{ id: "qwen3" }] },
];

const ids = (query: string, noneLabel?: string): string[] =>
  groupsFor(GROUPS, { query, noneLabel }).flatMap((group) =>
    group.items.map((item) => `${item.kind}:${item.key}`),
  );

const numbered = (prefix: string, count: number, fit: boolean) =>
  Array.from({ length: count }, (_, index) => ({ id: `${prefix}-${index}`, fit }));

const shown = (fitting: number, others: number, query = ""): string[] =>
  groupsFor(
    [
      {
        providerId: "p1",
        label: "Acme AI",
        models: [...numbered("other", others, false), ...numbered("made", fitting, true)],
      },
    ],
    { query },
  ).flatMap((group) => group.items.map((item) => item.model));

describe("model picker options", () => {
  test("lists every connection, with the clearing entry first only while nothing is typed", () => {
    expect(ids("", "As the role")).toEqual([
      "none:none",
      "model:p1:acme-large",
      "model:p1:acme-mini",
      "model:p2:qwen3",
    ]);
    expect(ids("qwen3", "As the role")[0]).not.toBe("none:none");
  });

  test("searches by words over the id and the connection name", () => {
    expect(matchesModel("local qw", "qwen3", "Local")).toBe(true);
    expect(ids("acme mini")).toEqual(["model:p1:acme-mini"]);
  });

  test("offers a typed id under each connection that does not list it", () => {
    expect(ids("qwen3")).toEqual(["custom:p1:qwen3", "model:p2:qwen3"]);
    expect(ids("brand-new")).toEqual(["custom:p1:brand-new", "custom:p2:brand-new"]);
  });

  test("never cuts off a model made for the choice, and fills the rest up to the limit", () => {
    expect(shown(2, 100)).toHaveLength(60);
    expect(shown(2, 100).slice(0, 2)).toEqual(["made-0", "made-1"]);
    expect(shown(90, 100)).toHaveLength(110);
    expect(shown(90, 100)).toContain("made-89");
    expect(shown(0, 100, "other-99")).toEqual(["other-99"]);
  });
});
