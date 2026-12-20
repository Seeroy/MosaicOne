import { expect, test } from "bun:test";
import { type CatalogItem, withNeeds } from "./with-needs.ts";

const item = (
  slug: string,
  needs: string[] = [],
  installedVersion: string | null = null,
): CatalogItem => ({
  moduleId: `acme.${slug}`,
  slug,
  needs: needs.map((need) => `acme.${need}`),
  installedVersion,
});

const slugs = (picked: string, catalog: CatalogItem[]): string[] =>
  withNeeds(
    catalog.filter(({ slug }) => slug === picked),
    catalog,
  ).map(({ slug }) => slug);

test("what a module needs comes before it, however deep", () => {
  expect(slugs("c", [item("a"), item("b", ["a"]), item("c", ["b", "a"])])).toEqual(["a", "b", "c"]);
});

test("an installed module is not taken again", () => {
  expect(slugs("b", [item("a", [], "1.0.0"), item("b", ["a"])])).toEqual(["b"]);
});

test("a loop and a module out of the catalog end the search", () => {
  expect(slugs("a", [item("a", ["b", "reminders"]), item("b", ["a"])])).toEqual(["b", "a"]);
});
