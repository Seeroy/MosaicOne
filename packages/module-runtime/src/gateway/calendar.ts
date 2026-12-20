import { z } from "zod";
import type { ModuleRef } from "../grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";
import { UserId } from "./params.ts";

function calendarOf({ grants, services }: GatewayContext, need: "read" | "write") {
  if (!grants.permissions.calendar[need])
    throw new PermissionDenied(`${grants.slug} has no permissions.calendar.${need}`);
  return services.calendar;
}

const moduleRef = ({ grants }: GatewayContext): ModuleRef => ({ id: grants.id, slug: grants.slug });

const Hour = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/);
const EventData = z.record(z.string(), z.unknown());

export const CALENDAR_HANDLERS = {
  "calendar.events": method(
    z.object({ userId: UserId, from: z.iso.datetime(), to: z.iso.datetime() }),
    (gateway, { userId, from, to }) =>
      calendarOf(gateway, "read").events(userId, new Date(from), new Date(to)),
  ),
  "calendar.list": method(z.object({ userId: UserId }), (gateway, { userId }) =>
    calendarOf(gateway, "read").calendars(userId),
  ),
  "calendar.free": method(
    z.object({
      userId: UserId,
      from: z.iso.datetime(),
      to: z.iso.datetime(),
      minutes: z.number().int().min(5).max(1440),
      dayStart: Hour.default("09:00"),
      dayEnd: Hour.default("21:00"),
      limit: z.number().int().min(1).max(50).default(10),
    }),
    (gateway, { userId, from, to, ...query }) =>
      calendarOf(gateway, "read").freeSlots(userId, {
        ...query,
        from: new Date(from),
        to: new Date(to),
      }),
  ),
  "calendar.create": method(
    z.object({ userId: UserId, event: EventData }),
    (gateway, { userId, event }) =>
      calendarOf(gateway, "write").create(moduleRef(gateway), userId, event),
  ),
  "calendar.update": method(
    z.object({ userId: UserId, eventId: z.uuid(), patch: EventData }),
    async (gateway, { userId, eventId, patch }) => {
      await calendarOf(gateway, "write").update(moduleRef(gateway), userId, eventId, patch);
    },
  ),
  "calendar.delete": method(
    z.object({ userId: UserId, eventId: z.uuid(), target: EventData.optional() }),
    async (gateway, { userId, eventId, target }) => {
      await calendarOf(gateway, "write").delete(moduleRef(gateway), userId, eventId, target);
    },
  ),
} satisfies Record<string, Handler>;
