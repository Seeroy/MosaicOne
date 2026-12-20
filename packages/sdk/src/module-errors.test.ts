import { describe, expect, test } from "bun:test";
import { ManifestSchema } from "./manifest.ts";
import {
  cleanErrorParams,
  defineErrors,
  ModuleError,
  moduleErrorTexts,
  thrownModuleError,
} from "./module-errors.ts";

const words = (title: string) => ({ title, explanation: "Why", action: "What to do" });

const base = {
  manifestVersion: 1,
  id: "acme.box",
  slug: "box",
  name: { ru: "Коробка", en: "Box" },
  version: "1.0.0",
  description: { ru: "Коробка", en: "Box" },
  author: { name: "Acme" },
  license: "MIT",
  tile: { color: "core", icon: "star" },
  engines: { mosaic: "*" },
  backend: { entry: "backend/index.js" },
  permissions: {},
};

describe("error codes of a module", () => {
  test("the manifest takes UPPER_SNAKE codes with a status of a refusal, and nothing else", () => {
    expect(ManifestSchema.parse(base).errors).toEqual({});
    expect(ManifestSchema.parse({ ...base, errors: { BOX_FULL: { status: 409 } } }).errors).toEqual(
      { BOX_FULL: { status: 409 } },
    );
    for (const errors of [
      { box_full: { status: 409 } },
      { "mod.notes.X": { status: 404 } },
      { BOX_FULL: { status: 500 } },
      { BOX_FULL: { status: 200 } },
      { BOX_FULL: { status: 409, title: "extra" } },
    ])
      expect(ManifestSchema.safeParse({ ...base, errors }).success).toBe(false);
  });

  test("defineErrors throws the codes it was given and refuses a malformed one", () => {
    const refuse = defineErrors(["BOX_FULL"]);
    const error = refuse("BOX_FULL", { limit: 3 }, "the box holds 3");
    expect(error).toBeInstanceOf(ModuleError);
    expect(error).toMatchObject({ name: "ModuleError", code: "BOX_FULL", params: { limit: 3 } });
    expect(error.message).toBe("the box holds 3");
    expect(() => defineErrors(["box-full"])).toThrow("UPPER_SNAKE_CASE");
  });

  test("a thrown error is read by its shape, so a copy of the class in a bundle counts", () => {
    const copy = Object.assign(new Error("said"), {
      name: "ModuleError",
      code: "BOX_FULL",
      params: { n: 1 },
    });
    expect(thrownModuleError(copy)).toEqual({
      code: "BOX_FULL",
      params: { n: 1 },
      message: "said",
    });
    expect(thrownModuleError(new Error("plain"))).toBeNull();
    expect(thrownModuleError("BOX_FULL")).toBeNull();
  });

  test("values are short primitives under plain names, the rest is dropped", () => {
    const long = "x".repeat(500);
    const cleaned = cleanErrorParams({
      title: `  <b>Milk</b>‮\n${long}`,
      count: 3,
      ok: true,
      bad: Number.NaN,
      nested: { a: 1 },
      list: [1],
      __proto__x: "no",
      "with-dash": "no",
    });
    expect(Object.keys(cleaned).toSorted()).toEqual(["count", "ok", "title"]);
    expect(String(cleaned["title"]).startsWith("<b>Milk</b> x")).toBe(true);
    expect(String(cleaned["title"])).toHaveLength(200);
    const many = Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`p${index}`, index]));
    expect(Object.keys(cleanErrorParams(many))).toHaveLength(8);
    expect(cleanErrorParams(null)).toEqual({});
  });

  test("the words of every declared code are needed in both languages", () => {
    const declared = { BOX_FULL: { status: 409 }, BOX_GONE: { status: 404 } } as const;
    const { texts, missing } = moduleErrorTexts(declared, {
      ru: { errors: { BOX_FULL: words("Полна"), BOX_GONE: words("Нет") } },
      en: { errors: { BOX_FULL: words("Full"), BOX_GONE: { title: "Gone" } } },
    });
    expect(texts.get("BOX_FULL")?.en.title).toBe("Full");
    expect(texts.has("BOX_GONE")).toBe(false);
    expect(missing).toEqual([
      "locales/en.json errors.BOX_GONE needs title, explanation and action",
    ]);
    expect(moduleErrorTexts(declared, { ru: null, en: "broken" }).missing).toHaveLength(4);
  });
});
