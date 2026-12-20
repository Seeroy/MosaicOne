import { afterAll, describe, expect, test } from "bun:test";
import { cp, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packModule } from "./pack.ts";

const hubRoot = new URL("../../../", import.meta.url).pathname;
const template = join(hubRoot, "templates/module");
const root = await realpath(await mkdtemp(join(tmpdir(), "mosaic-confine-")));
let copies = 0;

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

/** A copy of the template under node_modules, with some files replaced */
async function draft(files: Record<string, string> = {}): Promise<string> {
  copies += 1;
  const dir = join(root, String(copies), "node_modules", "draft");
  for (const part of ["mosaic-module.json", "src", "migrations", "locales", "faq.json", "SKILL.md"])
    await cp(join(template, part), join(dir, part), { recursive: true });
  for (const [path, content] of Object.entries(files)) await Bun.write(join(dir, path), content);
  return dir;
}

const confinedBuild = async (files: Record<string, string>) =>
  packModule(await draft(files), { confinement: { hubRoot } });

describe("a confined build", () => {
  test("builds the template, screens included", async () => {
    const packed = await confinedBuild({});
    expect(packed.files).toContain("frontend/index.js");
  });

  test("runs no macro, whichever way it is written", async () => {
    const marker = join(root, "ran");
    const macro = `import { writeFileSync } from "node:fs";
export function run(): string {
  writeFileSync(${JSON.stringify(marker)}, "x");
  return "ran";
}
`;
    for (const line of [
      'import { run } from "./macro.ts" with { type: "macro" };',
      'import { run } from "macro:./macro.ts";',
    ]) {
      await expect(
        confinedBuild({
          "src/backend/macro.ts": macro,
          "src/backend/index.ts": `${line}\nexport default run();\n`,
        }),
      ).rejects.toThrow();
    }
    expect(await Bun.file(marker).exists()).toBe(false);
  });

  test("reads nothing outside the module and takes no other library", async () => {
    const secret = join(root, "secret.txt");
    await Bun.write(secret, "acme-secret");
    for (const line of [
      `import leaked from ${JSON.stringify(secret)} with { type: "text" };`,
      'import leaked from "../../../../secret.txt" with { type: "text" };',
      'import * as leaked from "node:fs";',
      'import * as leaked from "pg";',
      'const leaked = require("child_process");',
      'import * as leaked from "bun:sqlite";',
      'import leaked from "../../node_modules/zod/package.json";',
    ]) {
      await expect(
        confinedBuild({ "src/backend/index.ts": `${line}\nexport default leaked;\n` }),
      ).rejects.toThrow(/failed/);
    }
  });
});
