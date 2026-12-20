import { hiddenModules } from "@mosaic/agent";
import type { Prisma } from "@mosaic/db";

/** Leaves out the events a hidden module put on the calendar: they are copies of its data */
export function notFromHidden(hidden: ReadonlySet<string>): Prisma.CalendarEventWhereInput[] {
  const sources = hiddenModules(hidden).map((slug) => `mod:${slug}`);
  // `notIn` alone would drop the owner's own events, whose source is null
  return sources.length === 0 ? [] : [{ OR: [{ source: null }, { source: { notIn: sources } }] }];
}
