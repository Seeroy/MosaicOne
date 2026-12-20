import type { AskReader, CoreTool } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { z } from "zod";
import { notFromHidden } from "./origin.ts";
import { createCalendarTools } from "./tools.ts";

const ListedSchema = z.looseObject({
  events: z.array(
    z.looseObject({
      eventId: z.string(),
      occurrence: z.string().nullable(),
      title: z.string(),
      start: z.string(),
    }),
  ),
});

/** The tool without the events of hidden modules in what it returns */
const withoutHidden = (
  prisma: Database,
  tool: CoreTool,
  hidden: ReadonlySet<string>,
): CoreTool => ({
  ...tool,
  run: async (input, context) => {
    const output = await tool.run(input, context);
    const listed = ListedSchema.safeParse(output);
    const kept = notFromHidden(hidden);
    if (!listed.success || kept.length === 0) return output;
    const ids = listed.data.events.map((event) => event.eventId);
    const rows = await prisma.calendarEvent.findMany({
      where: { userId: context.userId, id: { in: ids }, AND: kept },
      select: { id: true },
    });
    const open = new Set(rows.map((row) => row.id));
    return {
      ...listed.data,
      events: listed.data.events.filter((event) => open.has(event.eventId)),
    };
  },
});

/** `calendar_list` for a question to the search: a listed event can be cited and opens on its day */
export function calendarAskReaders(prisma: Database, hidden: ReadonlySet<string>): AskReader[] {
  return createCalendarTools(prisma)
    .filter((tool) => tool.name === "calendar_list")
    .map((tool): AskReader => ({
      section: "calendar",
      tool: withoutHidden(prisma, tool, hidden),
      finds: (output) => {
        const listed = ListedSchema.safeParse(output);
        if (!listed.success) return [];
        return listed.data.events.map((event) => {
          const key = event.occurrence ? `${event.eventId}@${event.occurrence}` : event.eventId;
          const link = new URLSearchParams({
            view: "day",
            date: event.start.slice(0, 10),
            event: key,
          });
          return { title: event.title, path: `/calendar?${link.toString()}`, source: "calendar" };
        });
      },
    }));
}
