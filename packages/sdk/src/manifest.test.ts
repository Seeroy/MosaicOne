import { describe, expect, test } from "bun:test";
import { ManifestSchema } from "./manifest.ts";
import { parseRefType, refType } from "./ref.ts";

const valid = {
  manifestVersion: 1,
  id: "mosaic.ping",
  slug: "ping",
  name: { ru: "Пинг", en: "Ping" },
  version: "0.1.0",
  description: { ru: "Проверка рантайма", en: "Runtime check" },
  author: { name: "Acme" },
  license: "MIT",
  tile: { color: "core", icon: "pulse" },
  engines: { mosaic: ">=0.0.0" },
  backend: { entry: "backend/index.js" },
};

const accepts = (...screens: unknown[]): boolean =>
  ManifestSchema.safeParse({ ...valid, frontend: { entry: "f.js", contributes: { screens } } })
    .success;

describe("ManifestSchema", () => {
  test("a minimal manifest gets defaults for permissions", () => {
    const manifest = ManifestSchema.parse(valid);
    expect(manifest.permissions.network).toEqual([]);
    expect(manifest.permissions.memory.shared).toBe("none");
  });

  test("a mosaic.* id must match its slug", () => {
    expect(ManifestSchema.safeParse({ ...valid, slug: "other" }).success).toBe(false);
  });

  test("several screens in the navigation need a title, an icon and a path without params", () => {
    const nav = { group: "modules", order: 1, title: { ru: "Раздел", en: "Section" }, icon: "sun" };
    const root = { path: "/", component: "X", nav };
    const bare = { path: "/", component: "X", nav: { group: "modules", order: 1 } };
    expect(accepts(root, { ...root, path: "/board" })).toBe(true);
    expect(accepts(bare)).toBe(true);
    expect(accepts(bare, { ...root, path: "/board" })).toBe(false);
    expect(accepts(root, { ...root, path: "/:id" })).toBe(false);
    expect(accepts({ ...root, nav: { ...nav, icon: "unicorn" } })).toBe(false);
  });

  test("a step of the tour opens a declared screen of a module with a main screen", () => {
    const words = { ru: "Раздел", en: "Section" };
    const parse = (path: string | undefined, screens: string[] = ["/", "/all", "/:id"]) =>
      ManifestSchema.safeParse({
        ...valid,
        frontend: {
          contributes: {
            screens: screens.map((at) => ({ path: at, view: "ping.today" })),
            tour: { title: words, text: words, ...(path !== undefined && { path }) },
          },
        },
      });
    expect(parse(undefined).data?.frontend?.contributes.tour?.path).toBe("/");
    expect(parse("/all").success).toBe(true);
    expect(parse("/board").success).toBe(false);
    expect(parse("/:id").success).toBe(false);
    expect(parse("/all", ["/all"]).success).toBe(false);
  });

  test("a mistyped right is rejected rather than dropped", () => {
    expect(ManifestSchema.safeParse({ ...valid, permissions: { notfy: true } }).success).toBe(
      false,
    );
  });

  test("an unknown slot is rejected", () => {
    const frontend = {
      entry: "f.js",
      contributes: { slots: [{ slot: "nowhere", component: "X" }] },
    };
    expect(ManifestSchema.safeParse({ ...valid, frontend }).success).toBe(false);
  });

  test("a package may bring themes, each with its own slug", () => {
    const theme = { id: "sea", name: { ru: "Море", en: "Sea" }, tokens: { radius: { card: 12 } } };
    expect(ManifestSchema.parse({ ...valid, themes: [theme] }).themes).toEqual([theme]);
    expect(ManifestSchema.parse(valid).themes).toEqual([]);
    expect(ManifestSchema.safeParse({ ...valid, themes: [{ ...theme, id: "Sea!" }] }).success).toBe(
      false,
    );
  });

  test("a bad semver is rejected", () => {
    expect(ManifestSchema.safeParse({ ...valid, version: "1.0" }).success).toBe(false);
  });
});

const withFront = (frontend: unknown) => ManifestSchema.safeParse({ ...valid, frontend }).success;

const screen = (item: object) => ({ contributes: { screens: [{ path: "/", ...item }] } });

const at = (path: string) =>
  withFront({ contributes: { screens: [{ path, view: "ping.today" }] } });

const linking = (...entityLinks: object[]) =>
  withFront({
    contributes: {
      screens: ["/", "/:id", "/:list/:id"].map((path) => ({ path, view: "ping.today" })),
      entityLinks,
    },
  });

describe("screens and slots", () => {
  test("a front made of views needs no bundle", () => {
    expect(withFront(screen({ view: "ping.today" }))).toBe(true);
    expect(withFront(screen({ component: "Today" }))).toBe(false);
    expect(withFront({ entry: "f.js", ...screen({ component: "Today" }) })).toBe(true);
  });

  test("a place takes a component or a view of its own module, not both and not neither", () => {
    expect(withFront({ entry: "f.js", ...screen({}) })).toBe(false);
    expect(withFront({ entry: "f.js", ...screen({ component: "A", view: "ping.a" }) })).toBe(false);
    expect(withFront(screen({ view: "other.today" }))).toBe(false);
  });

  test("a path is made of words and params", () => {
    expect(at("/items/:itemId")).toBe(true);
    expect(at("/items/")).toBe(false);
    expect(at("/../x")).toBe(false);
  });

  test("a link of an entity names a declared screen with one place for the id", () => {
    expect(linking({ entity: "thing", path: "/:id" })).toBe(true);
    expect(linking({ entity: "thing", path: "/:other" })).toBe(false);
    expect(linking({ entity: "thing", path: "/" })).toBe(false);
    expect(linking({ entity: "thing", path: "/:list/:id" })).toBe(false);
    expect(linking({ entity: "thing", path: "/:id" }, { entity: "thing", path: "/:id" })).toBe(
      false,
    );
  });
});

describe("references to things of modules", () => {
  test("a type names a module and its kind of thing, and nothing of the core", () => {
    expect(parseRefType(refType("mosaic.tasks", "task"))).toEqual({
      module: "mosaic.tasks",
      entity: "task",
    });
    for (const type of ["draft", "job-result", "mosaic/task", "mosaic.tasks/Task", "a.b/c/d"])
      expect(parseRefType(type)).toBeNull();
  });
});

describe("aiProvider permission", () => {
  test("is off unless a module asks for it", () => {
    expect(ManifestSchema.parse(valid).permissions.aiProvider).toBe(false);
    expect(
      ManifestSchema.parse({ ...valid, permissions: { aiProvider: true } }).permissions.aiProvider,
    ).toBe(true);
  });
});
