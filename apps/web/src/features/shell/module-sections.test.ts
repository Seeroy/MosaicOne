import { describe, expect, test } from "bun:test";
import { readFold, sectionPathAt, sectionsOf, writeFold } from "./module-sections.ts";

const nav = (order: number, ru: string) => ({
  order,
  title: { ru, en: `${ru} en` },
  icon: "sun" as const,
});
const screens = [
  { path: "/board", component: "X", nav: nav(2, "Доска") },
  { path: "/", component: "X", nav: nav(1, "Сегодня") },
  { path: "/:id", component: "X" },
  { path: "/board/:id", component: "X" },
  { path: "/all", component: "X" },
];

describe("the sub-sections of a module", () => {
  test("go in their order, each with its own address", () => {
    expect(sectionsOf("tasks", screens, "ru").map(({ href, label }) => [href, label])).toEqual([
      ["/m/tasks", "Сегодня"],
      ["/m/tasks/board", "Доска"],
    ]);
  });

  test("a single screen of the navigation is the module itself", () => {
    expect(sectionsOf("tasks", screens.slice(1), "ru")).toEqual([]);
  });

  test("an item open over a section keeps it current", () => {
    const module = { href: "/m/tasks", screens };
    expect(sectionPathAt(module, "/m/tasks")).toBe("/");
    expect(sectionPathAt(module, "/m/tasks/abc")).toBe("/");
    expect(sectionPathAt(module, "/m/tasks/board/abc")).toBe("/board");
    expect(sectionPathAt(module, "/m/tasks/all")).toBe("/all");
    expect(sectionPathAt(module, "/m/tasks-old")).toBeNull();
    expect(sectionPathAt(module, "/calendar")).toBeNull();
  });
});

describe("the remembered folds", () => {
  test("a module nobody touched has no choice, a choice is kept beside the others", () => {
    expect(readFold(null, "tasks")).toBeUndefined();
    const stored = writeFold(writeFold(null, "tasks", true), "notes", false);
    expect(readFold(stored, "tasks")).toBe(true);
    expect(readFold(stored, "notes")).toBe(false);
    expect(readFold(writeFold(stored, "tasks", false), "tasks")).toBe(false);
  });
});
