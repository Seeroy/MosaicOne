import type { ComponentType } from "react";
import { z } from "zod";

export type ModuleProps = Readonly<Record<string, unknown>>;

const Bundle = z.object({
  components: z.record(
    z.string(),
    z.custom<ComponentType<ModuleProps>>((value) => typeof value === "function"),
  ),
  /** the sheet `pack` compiled for these screens */
  styles: z.string(),
});

// the bundle URL has version and hash, so one import per URL is always current
const loaded = new Map<string, Promise<z.output<typeof Bundle>>>();

export function loadBundle(url: string): Promise<z.output<typeof Bundle>> {
  const cached = loaded.get(url);
  if (cached) return cached;
  // the runtime carries every component a package may ask for, so no screen pays for it up front
  const pending = import("./mosaic-runtime.ts").then(async ({ installMosaicRuntime }) => {
    installMosaicRuntime();
    const module: unknown = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
    return Bundle.parse(module);
  });
  loaded.set(url, pending);
  return pending;
}
