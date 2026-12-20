import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DraftError, ModuleDrafts } from "./drafts.ts";

const hubRoot = new URL("../../../", import.meta.url).pathname;
const dataDir = await mkdtemp(join(tmpdir(), "mosaic-studio-"));
const drafts = new ModuleDrafts({ dataDir, hubRoot });
const owner = "owner";

afterAll(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

const manifest = (version: string, name = "habits"): string =>
  JSON.stringify({
    manifestVersion: 1,
    id: `studio.${name}`,
    slug: `my-${name}`,
    name: { ru: "Привычки", en: "Habits" },
    version,
    description: { ru: "Список привычек", en: "A list of habits" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "core", icon: "pulse" },
    engines: { mosaic: ">=0.0.0" },
    permissions: {},
    backend: { entry: "backend/index.js" },
    skill: "SKILL.md",
    faq: "faq.json",
  });

const backend = `import { defineBackend } from "@mosaic/sdk";
export default defineBackend({ activate() {} });
`;

const files = (version: string, sql = "CREATE TABLE habit (id uuid PRIMARY KEY);") => [
  { path: "mosaic-module.json", content: manifest(version) },
  { path: "src/backend/index.ts", content: backend },
  { path: "migrations/0001_init.sql", content: sql },
  { path: "SKILL.md", content: "# Habits" },
  { path: "faq.json", content: '{"items":[]}' },
  { path: "locales/ru.json", content: "{}" },
];

describe("module drafts", () => {
  test("take only the files of a module", async () => {
    for (const path of ["tsconfig.json", "package.json", "../x.ts", "src/backend/../../x.ts"]) {
      await expect(drafts.write(owner, "habits", [{ path, content: "{}" }])).rejects.toThrow(
        DraftError,
      );
    }
    await expect(drafts.write(owner, "../up", [])).rejects.toThrow(DraftError);
  });

  test("restore the files a write replaced", async () => {
    await drafts.write(owner, "habits", files("0.1.0"));
    const revision = await drafts.write(owner, "habits", [
      { path: "SKILL.md", content: "# Other" },
      { path: "locales/en.json", content: "{}" },
    ]);
    expect(await drafts.restore(owner, "habits", revision)).toBe(true);
    expect(await drafts.read(owner, "habits", "SKILL.md")).toBe("# Habits");
    expect(await drafts.files(owner, "habits")).not.toContain("locales/en.json");
  });

  test("build a package under the names of the studio", async () => {
    const { contents } = await drafts.build(owner, "habits");
    expect(contents.manifest.id).toBe("studio.habits");
    expect(await drafts.built(owner, "habits")).toBeDefined();
  });

  test("refuse the id of another module", async () => {
    await drafts.write(owner, "other", files("0.1.0"));
    await expect(drafts.build(owner, "other")).rejects.toThrow(/id studio.other/);
  });

  test("hold a new version to the installed one", async () => {
    const built = await drafts.built(owner, "habits");
    if (!built) throw new Error("not built");
    await drafts.markInstalled(owner, "habits", built.archive);
    await expect(drafts.build(owner, "habits")).rejects.toThrow(/Raise the version/);
    await drafts.write(owner, "habits", files("0.2.0", "CREATE TABLE other (id int);"));
    await expect(drafts.build(owner, "habits")).rejects.toThrow(/already applied/);
    await drafts.write(owner, "habits", files("0.2.0"));
    expect((await drafts.build(owner, "habits")).contents.manifest.version).toBe("0.2.0");
  });

  test("offer every file of the template", async () => {
    const template = await drafts.templateFiles();
    expect(template).toContain("mosaic-module.json");
    expect(template).toContain("src/frontend/index.tsx");
    expect(await drafts.templateFile("package.json")).toBeUndefined();
  });
});
