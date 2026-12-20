import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { Glob } from "bun";

const root = join(import.meta.dir, "..");

describe("what the web hands to module bundles", () => {
  test("covers every package the screens of modules and packages import", async () => {
    const runtime = await Bun.file(
      join(root, "apps/web/src/shared/modules/mosaic-runtime.ts"),
    ).text();
    const provided = new Set(
      [...runtime.matchAll(/^ {2}"?([@\w/.-]+)"?: \w+,$/gm)].map((m) => m[1]),
    );
    const missing: string[] = [];
    for (const file of new Glob(
      "{modules,external,templates}/*/src/frontend/**/*.{ts,tsx}",
    ).scanSync(root)) {
      const source = await Bun.file(join(root, file)).text();
      // type imports vanish at build time and need nothing from the host
      for (const match of source.matchAll(
        /^(?:import|export)(?! type)[^;]*?from "(@mosaic\/[^"]+)"/gm,
      )) {
        const name = match[1] ?? "";
        if (!provided.has(name)) missing.push(`${file}: ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });
});
