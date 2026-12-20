import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AppError, ModuleProblem } from "@mosaic/core";
import { ModuleError } from "@mosaic/sdk";
import { explainModuleError, loadErrorBook } from "./module-errors.ts";

const words = (title: string) => ({ title, explanation: "{n} of them", action: "Wait" });
const dirs: string[] = [];

async function packageWith(ru: unknown, en: unknown): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "mosaic-errors-"));
  dirs.push(dir);
  await Bun.write(join(dir, "locales/ru.json"), JSON.stringify(ru));
  await Bun.write(join(dir, "locales/en.json"), JSON.stringify(en));
  return dir;
}

afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
});

describe("a ModuleError becomes what the hub answers with", () => {
  const declared = { BOX_FULL: { status: 409 }, BOX_GONE: { status: 404 } } as const;

  test("a declared and worded code comes under the slug with its status and values", async () => {
    const dir = await packageWith(
      { errors: { BOX_FULL: words("Полна") } },
      { errors: { BOX_FULL: words("Full") } },
    );
    const book = await loadErrorBook("box", dir, { errors: declared });
    const explained = explainModuleError(
      "box",
      book,
      new ModuleError("BOX_FULL", { n: 3 }, "full, key sk-abcdefghijklmnop"),
    );
    expect(explained).toBeInstanceOf(ModuleProblem);
    expect(explained).toMatchObject({ code: "mod.box.BOX_FULL", params: { n: 3 } });
    if (!(explained instanceof ModuleProblem)) throw new Error("not a module problem");
    expect(explained.getStatus()).toBe(409);
    expect(explained.texts.ru.title).toBe("Полна");
    expect(explained.message).toBe("full, key sk-...");
  });

  test("an untranslated, undeclared or core code falls back with the redacted words as the detail", async () => {
    const dir = await packageWith({ errors: {} }, { errors: { BOX_GONE: words("Gone") } });
    const book = await loadErrorBook("box", dir, { errors: declared });
    for (const code of ["BOX_GONE", "BOX_LOST", "ADMIN_REQUIRED", "mod.other.BOX_FULL"]) {
      const explained = explainModuleError(
        "box",
        book,
        new ModuleError(code, {}, "said sk-abcdefghijklmnop"),
      );
      expect(explained).toBeInstanceOf(AppError);
      expect(explained).toMatchObject({
        code: "MODULE_ACTION_FAILED",
        detail: "said sk-...",
      });
    }
  });

  test("any other error passes as it is", () => {
    const plain = new Error("the disk is full");
    expect(explainModuleError("box", undefined, plain)).toBe(plain);
  });
});
