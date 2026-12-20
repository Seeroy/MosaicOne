import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// gzipped first load of the heaviest everyday screens, a few percent above what they weigh now
const BUDGET_KB = {
  "/(app)/page": 790,
  "/(app)/chat/page": 845,
  "/(app)/settings/page": 760,
  "/login/page": 410,
} as const satisfies Record<string, number>;

const dist = new URL("../.next/", import.meta.url);
const BuildManifest = z.object({ rootMainFiles: z.array(z.string()) });
const RouteManifest = z.object({ entryJSFiles: z.record(z.string(), z.array(z.string())) });

async function chunksOf(route: string): Promise<Set<string>> {
  const shared = BuildManifest.parse(
    JSON.parse(await readFile(new URL("build-manifest.json", dist), "utf8")),
  );
  const file = new URL(`server/app${route}_client-reference-manifest.js`, dist);
  // the manifest is a script that files itself under the route in a global
  await import(fileURLToPath(file));
  const filed = z.record(z.string(), z.unknown()).parse(Reflect.get(globalThis, "__RSC_MANIFEST"));
  const own = RouteManifest.parse(filed[route]);
  return new Set([...shared.rootMainFiles, ...Object.values(own.entryJSFiles).flat()]);
}

const over: string[] = [];
for (const [route, budget] of Object.entries(BUDGET_KB)) {
  let bytes = 0;
  for (const chunk of await chunksOf(route)) {
    bytes += Bun.gzipSync(await readFile(new URL(chunk, dist))).byteLength;
  }
  const size = Math.round(bytes / 1024);
  console.log(`${route.padEnd(24)} ${size} KB of ${budget} KB`);
  if (size > budget) over.push(route);
}
if (over.length > 0) {
  console.error(`First load JavaScript is over the budget: ${over.join(", ")}`);
  console.error("Load the new weight on demand, or raise the budget in this file with the reason");
  process.exit(1);
}
