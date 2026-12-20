// docs/module-sdk.md is what an author writes a module from: its examples and lists are held to the code
import { describe, expect, test } from "bun:test";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { UiNodeSchema } from "@mosaic/renderer";
import { ManifestSchema, MODULE_ICONS, PermissionsSchema, SLOTS } from "@mosaic/sdk";
import ts from "typescript";

const root = join(import.meta.dir, "..");
const doc = await Bun.file(join(root, "docs/module-sdk.md")).text();

// `<!-- check: ... -->` before a fence declares what the example leaves to the module
const FENCE = /(?:<!-- check:\n([\s\S]*?)-->\n)?^```(\w+)\n([\s\S]*?)^```$/gm;
const blocks = [...doc.matchAll(FENCE)].map(([, prelude = "", lang = "", code = ""]) => ({
  prelude,
  lang,
  code,
}));

const section = (from: string, to: string): string =>
  doc.slice(doc.indexOf(`\n${from}`), doc.indexOf(`\n${to}`));

const keysOf = (value: unknown, prefix = ""): string[] =>
  typeof value !== "object" || value === null
    ? []
    : Object.entries(value).flatMap(([key, child]) => {
        const path = Array.isArray(value) ? prefix : `${prefix}.${key}`;
        return [path, ...keysOf(child, path)];
      });

// under node_modules, so the examples resolve packages as a module does and no tool of the repo picks them up
const dir = join(root, "node_modules/.cache/module-sdk-doc");

async function writeExamples(): Promise<string[]> {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const files: string[] = [];
  for (const [index, block] of blocks.entries()) {
    if (block.lang !== "ts" && block.lang !== "tsx") continue;
    const file = `example-${index}.${block.lang}`;
    await Bun.write(join(dir, file), `${block.prelude}${block.code}\nexport {};\n`);
    files.push(file);
  }
  return files;
}

describe("docs/module-sdk.md", () => {
  test("the manifest example passes ManifestSchema and loses no key", () => {
    const example = blocks.find((block) => block.code.startsWith("// mosaic-module.json"));
    const raw: unknown = ts.parseConfigFileTextToJson("manifest.json", example?.code ?? "").config;
    const parsed = ManifestSchema.parse(raw);
    const kept = new Set(keysOf(parsed));
    expect(keysOf(raw).filter((key) => !kept.has(key))).toEqual([]);
    // and it shows every field and every right there is
    expect(Object.keys(ManifestSchema.shape).filter((key) => !kept.has(`.${key}`))).toEqual([]);
    const rights = Object.keys(PermissionsSchema.unwrap().shape);
    expect(rights.filter((key) => !keysOf(raw).includes(`.permissions.${key}`))).toEqual([]);
  });

  test("every TypeScript example passes the typecheck", async () => {
    const files = await writeExamples();
    await Bun.write(
      join(dir, "tsconfig.json"),
      JSON.stringify({
        extends: join(root, "packages/config/tsconfig.base.json"),
        compilerOptions: {
          lib: ["ESNext", "DOM", "DOM.Iterable"],
          jsx: "react-jsx",
          // an example names what the module has elsewhere
          noUnusedLocals: false,
          noUnusedParameters: false,
        },
        files,
      }),
    );
    const run = Bun.spawnSync([process.execPath, join(root, "node_modules/.bin/tsc"), "-p", dir]);
    expect(run.stdout.toString()).toBe("");
    expect(run.exitCode).toBe(0);
  }, 60_000);

  test("the view example draws a tree the renderers accept", async () => {
    await writeExamples();
    const index = blocks.findIndex((block) => block.code.includes("export const todayView"));
    const { todayView } = await import(join(dir, `example-${index}.ts`));
    const data = { items: [{ id: "1", title: "Call Acme", dueLabel: "today", overdue: true }] };
    for (const items of [data.items, []]) {
      UiNodeSchema.parse(todayView.render({ items }, (key: string) => key));
    }
  });

  test("names every slot and every icon of a manifest", () => {
    const slots = section("### 5.2", "### 5.3");
    expect(SLOTS.filter((slot) => !slots.includes(`| \`${slot}\` |`))).toEqual([]);
    const manifest = section("## 2.", "### 2.1");
    expect(MODULE_ICONS.filter((icon) => !manifest.includes(`\`${icon}\``))).toEqual([]);
  });

  test("lists the fields of every node of the UI schema", async () => {
    const source = await Bun.file(join(root, "packages/renderer/src/schema.ts")).text();
    const types = [...source.matchAll(/type: z\.literal\("(\w+)"\)/g)].map((found) => found[1]);
    const nodes = section("### 4.2", "### 4.3");
    expect(types.filter((type) => !nodes.includes(`\n| \`${type}\` |`))).toEqual([]);
  });
});
