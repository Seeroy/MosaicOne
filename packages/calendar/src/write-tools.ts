import { type CoreTool, defineCoreTool } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { describeWhen } from "@mosaic/sdk";
import type { z } from "zod";
import { createEvent, deleteEvent, getEvent, updateEvent } from "./events.ts";
import { type Owner, ownerOf } from "./owner.ts";
import { defaultReminders } from "./reminders.ts";
import type { EventFields } from "./schemas.ts";
import { getSettings } from "./settings.ts";
import {
  assertEventCardPin,
  createRows,
  deleteRows,
  eventCardPin,
  updateRows,
} from "./tool-cards.ts";
import {
  CreateInput,
  DeleteInput,
  toFields,
  toPatch,
  toWallClock,
  UpdateInput,
} from "./tool-inputs.ts";

const DEFAULT_MINUTES = 60;

export function createCalendarWriteTools(prisma: Database): CoreTool[] {
  const fieldsOf = async (
    input: z.output<typeof CreateInput>,
    owner: Owner,
  ): Promise<EventFields> =>
    toFields(input, {
      timeZone: owner.timeZone,
      minutes: DEFAULT_MINUTES,
      reminders: input.reminders ?? defaultReminders(await getSettings(prisma), input.allDay),
    });

  const create = defineCoreTool({
    name: "calendar_create_event",
    label: { ru: "Событие в календаре", en: "Calendar event" },
    about: ({ title, start }, { timeZone, locale }) =>
      `${title}, ${describeWhen(toWallClock(start, timeZone), timeZone, locale)}`,
    description:
      "Create an event on the owner's calendar: a time or an all-day date, optionally repeating and with reminders (the owner's usual one when none is named). The owner confirms a card first; if it clashes with another event the card says so.",
    kind: "write",
    input: CreateInput,
    preview: async (input, context) => {
      const owner = ownerOf(context);
      const fields = await fieldsOf(input, owner);
      return {
        kind: "properties",
        rows: await createRows(prisma, owner, fields),
        pin: eventCardPin(fields, owner.timeZone, fields.allDay),
      };
    },
    run: async (input, context) => {
      const owner = ownerOf(context);
      const fields = await fieldsOf(input, owner);
      assertEventCardPin(context.pin, eventCardPin(fields, owner.timeZone, fields.allDay));
      const event = await createEvent(prisma, owner, fields);
      return {
        eventId: event.id,
        title: event.title,
        start: fields.start,
        reminderMinutesBefore: fields.reminders,
      };
    },
  });

  const update = defineCoreTool({
    name: "calendar_update_event",
    label: { ru: "Изменить событие", en: "Change an event" },
    about: async ({ eventId }) => (await getEvent(prisma, eventId)).row.title,
    description:
      "Change an event: title, time, place, notes, calendar, repeat or reminders. For a repeating event say whether `this` occurrence (with its `occurrence` name) or `all` of them. The owner confirms a card with the changes.",
    kind: "write",
    input: UpdateInput,
    preview: async (input, context) => {
      const { row } = await getEvent(prisma, input.eventId);
      const patch = toPatch(input, row);
      return {
        kind: "properties",
        rows: updateRows(ownerOf(context), row, patch),
        pin: eventCardPin(patch, row.timeZone, row.allDay),
      };
    },
    run: async (input, context) => {
      const { row } = await getEvent(prisma, input.eventId);
      const patch = toPatch(input, row);
      assertEventCardPin(context.pin, eventCardPin(patch, row.timeZone, row.allDay));
      const { after } = await updateEvent(prisma, ownerOf(context), input.eventId, patch);
      return { eventId: after.id, title: after.title };
    },
  });

  const remove = defineCoreTool({
    name: "calendar_delete_event",
    label: { ru: "Удалить событие", en: "Delete an event" },
    about: async ({ eventId }) => (await getEvent(prisma, eventId)).row.title,
    description:
      "Delete an event, or for a repeating one a single occurrence (`scope` this, with its `occurrence` name). Always asks the owner first.",
    kind: "destructive",
    input: DeleteInput,
    preview: async (input, context) => ({
      kind: "properties",
      rows: await deleteRows(prisma, ownerOf(context), input),
    }),
    run: async (input, context) => {
      const row = await deleteEvent(prisma, ownerOf(context), input.eventId, input);
      return { eventId: row.id, title: row.title, deleted: input.scope };
    },
  });

  return [create, update, remove];
}
