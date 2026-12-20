import { type CoreTool, grouped } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { createCalendarReadTools } from "./read-tools.ts";
import { createSharedCalendarTools } from "./shared-tools.ts";
import { createCalendarWriteTools } from "./write-tools.ts";

/** times are the owner's wall clock so the model never converts zones (ADR-0019) */
export function createCalendarTools(prisma: Database): CoreTool[] {
  return grouped("calendar", [
    ...createCalendarReadTools(prisma),
    ...createCalendarWriteTools(prisma),
    ...createSharedCalendarTools(prisma),
  ]);
}
