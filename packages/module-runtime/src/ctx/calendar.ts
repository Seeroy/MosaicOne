import type { ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
import type { CtxEnv } from "./env.ts";
import { once } from "./registrations.ts";

const CalendarEvents = z.array(
  z.object({
    eventId: z.string(),
    calendarId: z.string(),
    title: z.string(),
    location: z.string(),
    allDay: z.boolean(),
    start: z.string(),
    end: z.string(),
    timeZone: z.string(),
    startsAt: z.string(),
    endsAt: z.string(),
    busy: z.boolean(),
    ref: z.object({ type: z.string(), id: z.string() }).nullable(),
  }),
);

const Calendars = z.array(
  z.object({ id: z.string(), name: z.string(), color: z.string(), isDefault: z.boolean() }),
);
const FreeSlots = z.array(z.object({ start: z.string(), end: z.string() }));
const CreatedEvent = z.object({ eventId: z.string() });

export function ctxCalendar({ call, registered }: CtxEnv): ModuleCtx["calendar"] {
  return {
    registerLayer(layer) {
      // a host lists its layers in `describe` and answers `load` and `move` calls, like a module in the core
      once(registered.layers, "Calendar layer", layer.id, layer);
    },
    async events(request) {
      return CalendarEvents.parse(await call("calendar.events", request));
    },
    async calendars(userId) {
      return Calendars.parse(await call("calendar.list", { userId }));
    },
    async freeSlots(request) {
      return FreeSlots.parse(await call("calendar.free", request));
    },
    async createEvent(userId, event) {
      return CreatedEvent.parse(await call("calendar.create", { userId, event }));
    },
    async updateEvent(userId, eventId, patch) {
      await call("calendar.update", { userId, eventId, patch });
    },
    async deleteEvent(userId, eventId, target) {
      await call("calendar.delete", { userId, eventId, target });
    },
  };
}
