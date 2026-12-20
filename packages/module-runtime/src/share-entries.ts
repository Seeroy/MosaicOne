import { type ShareOpening, shareOpening, widgetRun } from "@mosaic/core";
import type { HostRequest } from "./host/protocol.ts";

// any other entry opens no shared data, whatever its caller was allowed (ADR-0079)

const MAY_OPEN: ReadonlySet<HostRequest["type"]> = new Set([
  "tool.run",
  "tool.preview",
  "tool.summary",
  "tool.undo",
  "http",
  "view",
  "search",
  "links.resolve",
  "links.search",
  "entity.evaluate",
  "entity.commit",
]);

/** what the caller asked for, when this entry may have it; a widget being redrawn gets nothing */
export function openingOf(entry: HostRequest["type"]): ShareOpening | undefined {
  return MAY_OPEN.has(entry) && !widgetRun() ? shareOpening() : undefined;
}
