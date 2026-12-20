import {
  createEvent,
  deleteEvent,
  EventFieldsSchema,
  EventPatchSchema,
  EventScopeSchema,
  findFree,
  listCalendars,
  listOccurrences,
  LocalDateTimeSchema,
  occurrenceView,
  type Owner,
  updateEvent,
} from "@mosaic/calendar";
import { type Database, recordAudit, runAsSystem } from "@mosaic/core";
import { z } from "zod";
import { asOwner } from "./as-owner.ts";
import type { CoreServices } from "./gateway-services.ts";
import type { ModuleRef } from "./grants.ts";

const DeleteTarget = z.object({
  scope: EventScopeSchema.default("all"),
  occurrence: LocalDateTimeSchema.optional(),
});

export function calendarService(prisma: Database): CoreServices["calendar"] {
  const ownerOf = async (userId: string): Promise<Owner> => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { timezone: true, language: true },
    });
    return { userId, timeZone: user.timezone, language: user.language };
  };

  /** A module may change only the events it created, any other id does not exist for it */
  const ownEvent = async (module: ModuleRef, eventId: string): Promise<void> => {
    const found = await prisma.calendarEvent.count({
      where: { id: eventId, source: `mod:${module.slug}` },
    });
    if (found === 0) throw new Error(`${module.slug} has no event ${eventId} of its own`);
  };

  const auditCalendar = (
    module: ModuleRef,
    userId: string,
    action: "create" | "update" | "delete",
    row: { id: string; title: string },
  ): Promise<unknown> =>
    runAsSystem(() =>
      recordAudit(prisma, {
        userId,
        action: `module.${module.slug}.calendar.${action}`,
        category: "calendar",
        source: "module",
        actor: "module",
        moduleId: module.id,
        resourceType: "calendar_event",
        resourceId: row.id,
        resourceName: row.title,
        result: "success",
      }),
    );

  return {
    events: (userId, from, to) =>
      asOwner(userId, async () =>
        (await listOccurrences(prisma, { from, to })).map((item) => {
          const view = occurrenceView(item);
          return {
            eventId: view.eventId,
            calendarId: view.calendarId,
            title: view.title,
            location: view.location,
            allDay: view.allDay,
            start: view.start,
            end: view.end,
            timeZone: view.timeZone,
            startsAt: view.startsAt.toISOString(),
            endsAt: view.endsAt.toISOString(),
            busy: view.busy,
            ref: view.ref,
          };
        }),
      ),
    calendars: (userId) =>
      asOwner(userId, async () =>
        (await listCalendars(prisma, await ownerOf(userId))).map(
          ({ id, name, color, isDefault }) => ({ id, name, color, isDefault }),
        ),
      ),
    freeSlots: (userId, query) =>
      asOwner(userId, async () =>
        (await findFree(prisma, await ownerOf(userId), query)).map((slot) => ({
          start: slot.startsAt.toISOString(),
          end: slot.endsAt.toISOString(),
        })),
      ),
    create: (module, userId, event) =>
      asOwner(userId, async () => {
        const row = await createEvent(
          prisma,
          await ownerOf(userId),
          EventFieldsSchema.parse(event),
          new Date(),
          `mod:${module.slug}`,
        );
        await auditCalendar(module, userId, "create", row);
        return { eventId: row.id };
      }),
    update: (module, userId, eventId, patch) =>
      asOwner(userId, async () => {
        await ownEvent(module, eventId);
        const { after } = await updateEvent(
          prisma,
          await ownerOf(userId),
          eventId,
          EventPatchSchema.parse(patch),
        );
        await auditCalendar(module, userId, "update", after);
      }),
    delete: (module, userId, eventId, target) =>
      asOwner(userId, async () => {
        await ownEvent(module, eventId);
        const row = await deleteEvent(
          prisma,
          await ownerOf(userId),
          eventId,
          DeleteTarget.parse(target ?? {}),
        );
        await auditCalendar(module, userId, "delete", row);
      }),
  };
}
