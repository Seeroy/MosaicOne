import { expect, test } from "bun:test";
import { join } from "node:path";
import { Glob } from "bun";

const root = join(import.meta.dir, "..");

// an import the host does not hand out builds fine and fails only in the browser
test("every ui component a module or package imports is handed out by the web host", async () => {
  const host = await Bun.file(join(root, "apps/web/src/shared/modules/mosaic-runtime.ts")).text();
  const missing = new Set<string>();
  for await (const file of new Glob(
    "{modules,external,templates}/*/src/frontend/**/*.{ts,tsx}",
  ).scan(root)) {
    const source = await Bun.file(join(root, file)).text();
    for (const [, wanted] of source.matchAll(/^(?!import type)[^;]*?from "(@mosaic\/ui\/[^"]+)"/gm))
      if (wanted && !host.includes(`"${wanted}":`)) missing.add(`${file}: ${wanted}`);
  }
  expect([...missing]).toEqual([]);
});
