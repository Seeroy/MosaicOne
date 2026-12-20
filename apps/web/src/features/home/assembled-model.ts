import type { HomeBuiltWidget } from "@mosaic/api-client";

/** null if it also reads the core, which mixes all modules */
export function modulesOf(widget: HomeBuiltWidget): string[] | null {
  const slugs = widget.sources.map(({ tool }) => (tool.includes(".") ? tool.split(".")[0] : null));
  return slugs.every((slug): slug is string => typeof slug === "string")
    ? [...new Set(slugs)]
    : null;
}

const SETTLE_MS = 500;

/** Asking before the api floor would return the same result */
export function delayAfterChange(
  data: { computedAt: Date; floorSeconds: number } | undefined,
  now: number,
): number {
  if (!data) return SETTLE_MS;
  return Math.max(SETTLE_MS, data.computedAt.getTime() + data.floorSeconds * 1000 - now);
}
