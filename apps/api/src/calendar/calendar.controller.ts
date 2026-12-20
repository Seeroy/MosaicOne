import {
  type CalendarRow,
  createCalendar,
  createEvent,
  dayBounds,
  deleteCalendar,
  deleteEvent,
  displayTimes,
  EntityRefSchema,
  getEvent,
  getSettings,
  listCalendars,
  listOccurrences,
  occurrenceView,
  putSettings,
  updateCalendar,
  updateEvent,
} from "@mosaic/calendar";
import {
  Audit,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  RequestContext,
} from "@mosaic/core";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import {
  EventViewSchema,
  CalendarViewSchema,
  CalendarListSchema,
  CreateCalendarSchema,
  UpdateCalendarSchema,
  OccurrenceListSchema,
  RangeQuery,
  CreateEventSchema,
  UpdateEventSchema,
  DeleteQuery,
  SettingsViewSchema,
  SettingsSchema,
  calendarIdsOf,
} from "./calendar.schemas.ts";
import { calendarOwner } from "./calendar-owner.ts";

type EventView = z.output<typeof EventViewSchema>;

const calendarView = (row: CalendarRow): z.output<typeof CalendarViewSchema> => ({
  id: row.id,
  name: row.name,
  color: row.color,
  isDefault: row.isDefault,
});

/** ADR-0019 */
@TokenSection("calendar")
@Controller("calendar")
export class CalendarController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  private async eventView(eventId: string): Promise<EventView> {
    const { row, exceptions } = await getEvent(this.prisma, eventId);
    const shown = displayTimes(row);
    return {
      id: row.id,
      calendarId: row.calendarId,
      title: row.title,
      notes: row.notes,
      location: row.location,
      allDay: row.allDay,
      start: shown.start,
      end: shown.end,
      timeZone: row.timeZone,
      rrule: row.rrule,
      busy: row.busy,
      reminders: row.reminders,
      ref: EntityRefSchema.nullable().catch(null).parse(row.ref),
      exceptions: exceptions.map((item) => ({
        originalLocal: item.originalLocal,
        kind: item.kind,
      })),
      createdAt: row.createdAt,
    };
  }

  @Get("calendars")
  @Endpoint({
    operationId: "listCalendars",
    summary: "The owner's calendars; the first call creates the default one",
    response: CalendarListSchema,
  })
  async calendars(): Promise<z.output<typeof CalendarListSchema>> {
    return {
      calendars: (await listCalendars(this.prisma, await calendarOwner(this.prisma))).map(
        calendarView,
      ),
    };
  }

  @Audit({ action: "calendar.create", category: "calendar", resourceType: "calendar" })
  @Post("calendars")
  @Endpoint({
    operationId: "createCalendar",
    summary: "Create a calendar",
    response: CalendarViewSchema,
    status: HttpStatus.CREATED,
  })
  async createCalendar(
    @Body({ schema: CreateCalendarSchema }) body: z.output<typeof CreateCalendarSchema>,
  ): Promise<z.output<typeof CalendarViewSchema>> {
    const row = await createCalendar(this.prisma, await calendarOwner(this.prisma), body);
    RequestContext.auditNote({
      resourceId: row.id,
      resourceName: row.name,
      changes: diffChanges(null, calendarView(row)),
    });
    return calendarView(row);
  }

  @Audit({ action: "calendar.update", category: "calendar", resourceType: "calendar" })
  @Patch("calendars/:id")
  @Endpoint({
    operationId: "updateCalendar",
    summary: "Rename a calendar, change its colour or make it the default",
    response: CalendarViewSchema,
  })
  async updateCalendar(
    @Param("id", { schema: idParam }) calendarId: string,
    @Body({ schema: UpdateCalendarSchema }) body: z.output<typeof UpdateCalendarSchema>,
  ): Promise<z.output<typeof CalendarViewSchema>> {
    const { before, after } = await updateCalendar(this.prisma, calendarId, body);
    RequestContext.auditNote({
      resourceId: after.id,
      resourceName: after.name,
      changes: diffChanges(calendarView(before), calendarView(after)),
    });
    return calendarView(after);
  }

  @Audit({ action: "calendar.delete", category: "calendar", resourceType: "calendar" })
  @Delete("calendars/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteCalendar",
    summary: "Delete a calendar with its events; the last calendar stays",
    status: HttpStatus.NO_CONTENT,
  })
  async removeCalendar(@Param("id", { schema: idParam }) calendarId: string): Promise<void> {
    const row = await deleteCalendar(this.prisma, await calendarOwner(this.prisma), calendarId);
    RequestContext.auditNote({ resourceId: row.id, resourceName: row.name });
  }

  @Get("events")
  @Endpoint({
    operationId: "listCalendarEvents",
    summary: "What is on the calendar in a period, repeats unrolled into occurrences",
    response: OccurrenceListSchema,
  })
  async events(
    @Query({ schema: RangeQuery }) query: z.output<typeof RangeQuery>,
  ): Promise<z.output<typeof OccurrenceListSchema>> {
    const ids = calendarIdsOf(query.calendarIds);
    const owner = await calendarOwner(this.prisma);
    const items = await listOccurrences(this.prisma, {
      ...dayBounds(owner.timeZone, query.from, query.to),
      ...(ids ? { calendarIds: ids } : {}),
    });
    return { timeZone: owner.timeZone, events: items.map(occurrenceView) };
  }

  @Audit({ action: "calendar.event.create", category: "calendar", resourceType: "calendar_event" })
  @Post("events")
  @Endpoint({
    operationId: "createCalendarEvent",
    summary: "Create an event, single or repeating, with reminders",
    response: EventViewSchema,
    status: HttpStatus.CREATED,
  })
  async createEvent(
    @Body({ schema: CreateEventSchema }) body: z.output<typeof CreateEventSchema>,
  ): Promise<EventView> {
    const row = await createEvent(this.prisma, await calendarOwner(this.prisma), body);
    RequestContext.auditNote({
      resourceId: row.id,
      resourceName: row.title,
      changes: diffChanges(null, {
        title: row.title,
        start: row.startLocal,
        end: row.endLocal,
        rrule: row.rrule,
      }),
    });
    return this.eventView(row.id);
  }

  @Get("events/:id")
  @Endpoint({
    operationId: "getCalendarEvent",
    summary: "One event as stored, with the occurrences of its series that were changed",
    response: EventViewSchema,
  })
  getOne(@Param("id", { schema: idParam }) eventId: string): Promise<EventView> {
    return this.eventView(eventId);
  }

  @Audit({ action: "calendar.event.update", category: "calendar", resourceType: "calendar_event" })
  @Patch("events/:id")
  @Endpoint({
    operationId: "updateCalendarEvent",
    summary: "Change an event, or with scope `this` one occurrence of a repeating event",
    response: EventViewSchema,
  })
  async updateEvent(
    @Param("id", { schema: idParam }) eventId: string,
    @Body({ schema: UpdateEventSchema }) body: z.output<typeof UpdateEventSchema>,
  ): Promise<EventView> {
    const { before, after } = await updateEvent(
      this.prisma,
      await calendarOwner(this.prisma),
      eventId,
      body,
    );
    const shape = (row: typeof before): Record<string, unknown> => ({
      title: row.title,
      start: row.startLocal,
      end: row.endLocal,
      rrule: row.rrule,
      location: row.location,
      reminders: row.reminders,
    });
    RequestContext.auditNote({
      resourceId: after.id,
      resourceName: after.title,
      changes: diffChanges(shape(before), shape(after)),
      details: { scope: body.scope, ...(body.occurrence ? { occurrence: body.occurrence } : {}) },
    });
    return this.eventView(eventId);
  }

  @Audit({ action: "calendar.event.delete", category: "calendar", resourceType: "calendar_event" })
  @Delete("events/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteCalendarEvent",
    summary: "Delete an event, or with scope `this` one occurrence of a repeating event",
    status: HttpStatus.NO_CONTENT,
  })
  async removeEvent(
    @Param("id", { schema: idParam }) eventId: string,
    @Query({ schema: DeleteQuery }) query: z.output<typeof DeleteQuery>,
  ): Promise<void> {
    const row = await deleteEvent(this.prisma, await calendarOwner(this.prisma), eventId, query);
    RequestContext.auditNote({
      resourceId: row.id,
      resourceName: row.title,
      details: {
        scope: query.scope,
        ...(query.occurrence ? { occurrence: query.occurrence } : {}),
      },
    });
  }

  @Get("settings")
  @Endpoint({
    operationId: "getCalendarSettings",
    summary: "How the owner wants the calendar to look; defaults until they change something",
    response: SettingsViewSchema,
  })
  async settings(): Promise<z.output<typeof SettingsViewSchema>> {
    const [owner, settings] = await Promise.all([
      calendarOwner(this.prisma),
      getSettings(this.prisma),
    ]);
    return { timeZone: owner.timeZone, settings };
  }

  @Audit({
    action: "calendar.settings.update",
    category: "calendar",
    resourceType: "calendar_settings",
  })
  @Put("settings")
  @Endpoint({
    operationId: "updateCalendarSettings",
    summary: "Save the view settings of the calendar",
    response: SettingsViewSchema,
  })
  async updateSettings(
    @Body({ schema: SettingsSchema }) body: z.output<typeof SettingsSchema>,
  ): Promise<z.output<typeof SettingsViewSchema>> {
    const owner = await calendarOwner(this.prisma);
    const before = await getSettings(this.prisma);
    const after = await putSettings(this.prisma, owner, body);
    RequestContext.auditNote({ changes: diffChanges({ ...before }, { ...after }) });
    return { timeZone: owner.timeZone, settings: after };
  }
}
