import { describe, expect, test } from "bun:test";
import { unzipSync } from "fflate";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { checkFrontendSource, MAX_FRONTEND_BYTES } from "./frontend-rules.ts";
import { packModule } from "./pack.ts";
import { providedByHost } from "./shim-plugin.ts";

const pingDir = new URL("../../module-runtime/test/fixtures/ping-module/", import.meta.url)
  .pathname;

describe("packModule", () => {
  test("packs the ping module with every part of the package", async () => {
    const result = await packModule(pingDir);
    const files = Object.keys(unzipSync(result.archive)).toSorted();
    expect(files).toEqual([
      "backend/index.js",
      "frontend/index.js",
      "locales/en.json",
      "locales/ru.json",
      "migrations/0001_init.sql",
      "mosaic-module.json",
    ]);
  });

  test("an unknown tile icon is a warning that names the known ones", async () => {
    const dir = await mkdtemp(join(tmpdir(), "mosaic-icon-"));
    const manifest = await Bun.file(join(pingDir, "mosaic-module.json")).json();
    await Bun.write(
      join(dir, "mosaic-module.json"),
      JSON.stringify({
        ...manifest,
        tile: { color: "core", icon: "unicorn" },
        frontend: undefined,
      }),
    );
    await Bun.write(join(dir, "src/backend/index.ts"), "export default {};\n");
    const result = await packModule(dir);
    await rm(dir, { recursive: true, force: true });
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('tile.icon "unicorn"');
    expect(result.warnings[0]).toContain("fork-knife");
    expect((await packModule(pingDir)).warnings).toEqual([]);
  });

  test("a declared error code without words in both languages fails the pack", async () => {
    const dir = await mkdtemp(join(tmpdir(), "mosaic-errors-"));
    const manifest = await Bun.file(join(pingDir, "mosaic-module.json")).json();
    await Bun.write(
      join(dir, "mosaic-module.json"),
      JSON.stringify({ ...manifest, frontend: undefined, errors: { PING_LOST: { status: 409 } } }),
    );
    await Bun.write(join(dir, "src/backend/index.ts"), "export default {};\n");
    const words = { title: "Пинг потерян", explanation: "Ответа нет", action: "Повторите" };
    await Bun.write(join(dir, "locales/ru.json"), JSON.stringify({ errors: { PING_LOST: words } }));
    await Bun.write(
      join(dir, "locales/en.json"),
      JSON.stringify({ errors: { PING_LOST: { title: "Ping lost" } } }),
    );
    const refused = await packModule(dir).catch((error: unknown) => error);
    await Bun.write(
      join(dir, "locales/en.json"),
      JSON.stringify({
        errors: {
          PING_LOST: { title: "Ping lost", explanation: "No answer", action: "Try again" },
        },
      }),
    );
    const packed = await packModule(dir);
    await rm(dir, { recursive: true, force: true });
    expect(String(refused)).toContain("locales/en.json errors.PING_LOST");
    expect(String(refused)).not.toContain("locales/ru.json");
    expect(packed.manifest.errors).toEqual({ PING_LOST: { status: 409 } });
  });

  test("the frontend bundle carries its styles, valid only under the package", async () => {
    const { archive } = await packModule(pingDir);
    const bundle = new TextDecoder().decode(unzipSync(archive)["frontend/index.js"]);
    const css = /const mosaicStyles\$ = (".*");/.exec(bundle)?.[1] ?? '""';
    const sheet = z.string().parse(JSON.parse(css));
    expect(sheet).toContain("@layer mosaic-packages{:where([data-mosaic-package=ping])");
    // a class only the kit uses: its components keep their variants inside a package
    expect(sheet).toContain(":where([data-mosaic-package=ping]) .sm\\:max-w-sm");
    // theme colours stay variables, and no theme is printed over the one of the hub
    expect(sheet).toContain("var(--surface-solid)");
    expect(sheet).not.toContain("--surface-solid:");
  });

  test("a frontend bundle may take a megabyte and no more", async () => {
    const dir = await mkdtemp(join(tmpdir(), "mosaic-size-"));
    const manifest = await Bun.file(join(pingDir, "mosaic-module.json")).json();
    await Bun.write(join(dir, "mosaic-module.json"), JSON.stringify(manifest));
    await Bun.write(join(dir, "src/backend/index.ts"), "export default {};\n");
    const sized = (bytes: number): Promise<number> =>
      Bun.write(
        join(dir, "src/frontend/index.tsx"),
        `export const blob = "${"a".repeat(bytes)}";\n`,
      );
    await sized(MAX_FRONTEND_BYTES - 1024);
    expect((await packModule(dir)).files).toContain("frontend/index.js");
    await sized(MAX_FRONTEND_BYTES);
    await expect(packModule(dir)).rejects.toThrow("the limit is 1048576 (1 MB)");
    await rm(dir, { recursive: true, force: true });
  });

  test("the same sources give the same sha256", async () => {
    const [first, second] = await Promise.all([packModule(pingDir), packModule(pingDir)]);
    expect(first.sha256).toBe(second.sha256);
  });

  test("the frontend bundle takes react and the ui kit from the host, not from itself", async () => {
    const result = await packModule(pingDir);
    const bundle = new TextDecoder().decode(unzipSync(result.archive)["frontend/index.js"]);
    expect(bundle).toContain('window.Mosaic.modules["react/jsx-runtime"]');
    expect(bundle).not.toContain("react.transitional.element");
  });
});

describe("providedByHost", () => {
  test("react-query is the host's instance, not a copy in the bundle", async () => {
    const dir = await mkdtemp(join(tmpdir(), "mosaic-shim-"));
    const entry = join(dir, "index.ts");
    await Bun.write(
      entry,
      'import { useQuery } from "@tanstack/react-query";\nexport const used = useQuery;\n',
    );
    // the web app is where react-query lives in this repository
    const root = new URL("../../../apps/web/", import.meta.url).pathname;
    const built = await Bun.build({
      entrypoints: [entry],
      plugins: [providedByHost(root, "ping")],
    });
    const bundle = (await built.outputs[0]?.text()) ?? "";
    await rm(dir, { recursive: true, force: true });
    expect(bundle).toContain('window.Mosaic.modules["@tanstack/react-query"]');
    expect(bundle).not.toContain("QueryObserver {");
  });
});

describe("checkFrontendSource", () => {
  test("flags hard-coded colours and direct fetch", () => {
    const source = 'const a = "#ff0000";\nfetch("/x");\nconst ok = "text-muted-foreground";';
    const rules = checkFrontendSource("a.tsx", source).map((item) => `${item.line}:${item.rule}`);
    expect(rules).toEqual(["1:hard-coded colour", "2:direct network call, use useModuleApi"]);
  });

  test("a clean source has no violations", () => {
    expect(checkFrontendSource("a.tsx", 'const cls = "bg-primary";')).toEqual([]);
  });
});
