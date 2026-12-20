import {
  dayBounds,
  openSharedWriter,
  sharedCalendars,
  sharedEvent,
  sharedOccurrences,
  occurrenceView,
  type SharedWriter,
} from "@mosaic/calendar";
import {
  Audit,
  CommonErrors,
  AppError,
  type Database,
  diffChanges,
  Endpoint,
  InjectPrisma,
  openingShares,
  PERSON_READS,
  PERSON_SHARES,
  RateLimiter,
  RequestContext,
  ShareErrors,
  takeGrantWrite,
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
  Query,
} from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { calendarOwner } from "./calendar-owner.ts";
import {
  CreateSharedEventSchema,
  DeleteQuery,
  RangeQuery,
  SharedCalendarListSchema,
  SharedEventViewSchema,
  SharedOccurrenceListSchema,
  UpdateSharedEventSchema,
  calendarIdsOf,
} from "./calendar.schemas.ts";

const WRITE_ERRORS = [CommonErrors.NOT_FOUND, ShareErrors.SHARE_READ_ONLY] as const;

/** Calendars shared with the account; API tokens open nothing here (ADR-0079) */
@SessionOnly()
@Controller("calendar/shared")
export class SharedCalendarController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly limiter: RateLimiter,
  ) {}

  private async view(
    calendarId: string,
    eventId: string,
  ): Promise<z.output<typeof SharedEventViewSchema>> {
    const found = await openingShares(PERSON_READS, () =>
      sharedEvent(this.prisma, RequestContext.userId(), calendarId, eventId),
    );
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return found;
  }

  /** a write lands in the calendar of its owner, within the write budget of the grant */
  private async write<T>(
    calendarId: string,
    work: (writer: SharedWriter) => Promise<T>,
  ): Promise<T> {
    const owner = await calendarOwner(this.prisma);
    return openingShares(PERSON_SHARES, async () =>
      work(
        await openSharedWriter(this.prisma, owner, calendarId, (access) =>
          takeGrantWrite(this.limiter, access.grantId),
        ),
      ),
    );
  }

  @Get()
  @Endpoint({
    operationId: "listSharedCalendars",
    summary: "The calendars other people shared with the account, each with its owner",
    response: SharedCalendarListSchema,
  })
  async calendars(): Promise<z.output<typeof SharedCalendarListSchema>> {
    const found = await openingShares(PERSON_READS, () =>
      sharedCalendars(this.prisma, RequestContext.userId()),
    );
    return {
      calendars: found.map((item) => ({
        grantId: item.grantId,
        id: item.calendarId,
        name: item.name,
        color: item.color,
        level: item.level,
        owner: { id: item.ownerId, name: item.ownerName },
        inBrief: item.inBrief,
      })),
    };
  }

  @Get("events")
  @Endpoint({
    operationId: "listSharedCalendarEvents",
    summary: "What is on the shared calendars in a period, repeats unrolled into occurrences",
    response: SharedOccurrenceListSchema,
  })
  async events(
    @Query({ schema: RangeQuery }) query: z.output<typeof RangeQuery>,
  ): Promise<z.output<typeof SharedOccurrenceListSchema>> {
    const ids = calendarIdsOf(query.calendarIds);
    const owner = await calendarOwner(this.prisma);
    const items = await openingShares(PERSON_READS, () =>
      sharedOccurrences(this.prisma, owner.userId, {
        ...dayBounds(owner.timeZone, query.from, query.to),
        calendarIds: ids,
      }),
    );
    return {
      timeZone: owner.timeZone,
      events: items.map((item) => {
        const { reminders: _reminders, ref: _ref, ...view } = occurrenceView(item);
        return { ...view, ownerName: item.ownerName, level: item.level, readOnly: item.readOnly };
      }),
    };
  }

  @Get(":calendarId/events/:id")
  @Endpoint({
    operationId: "getSharedCalendarEvent",
    summary: "One event of a shared calendar as stored",
    response: SharedEventViewSchema,
  })
  getOne(
    @Param("calendarId", { schema: idParam }) calendarId: string,
    @Param("id", { schema: idParam }) eventId: string,
  ): Promise<z.output<typeof SharedEventViewSchema>> {
    return this.view(calendarId, eventId);
  }

  @Audit({ action: "calendar.event.create", category: "calendar", resourceType: "calendar_event" })
  @Post(":calendarId/events")
  @Endpoint({
    operationId: "createSharedCalendarEvent",
    summary:
      "Create an event in a shared calendar that may be edited; it lands in the calendar of its owner",
    response: SharedEventViewSchema,
    status: HttpStatus.CREATED,
    errors: [...WRITE_ERRORS],
  })
  async create(
    @Param("calendarId", { schema: idParam }) calendarId: string,
    @Body({ schema: CreateSharedEventSchema }) body: z.output<typeof CreateSharedEventSchema>,
  ): Promise<z.output<typeof SharedEventViewSchema>> {
    const row = await this.write(calendarId, async (writer) => {
      const made = await writer.create(body);
      RequestContext.auditNote({
        resourceId: made.id,
        resourceName: made.title,
        changes: diffChanges(null, {
          title: made.title,
          start: made.startLocal,
          end: made.endLocal,
        }),
        details: { owner: writer.access.ownerName, calendarId },
      });
      return made;
    });
    return this.view(calendarId, row.id);
  }

  @Audit({ action: "calendar.event.update", category: "calendar", resourceType: "calendar_event" })
  @Patch(":calendarId/events/:id")
  @Endpoint({
    operationId: "updateSharedCalendarEvent",
    summary:
      "Change an event of a shared calendar that may be edited, or with scope `this` one occurrence",
    response: SharedEventViewSchema,
    errors: [...WRITE_ERRORS],
  })
  async update(
    @Param("calendarId", { schema: idParam }) calendarId: string,
    @Param("id", { schema: idParam }) eventId: string,
    @Body({ schema: UpdateSharedEventSchema }) body: z.output<typeof UpdateSharedEventSchema>,
  ): Promise<z.output<typeof SharedEventViewSchema>> {
    await this.write(calendarId, async (writer) => {
      const { before, after } = await writer.update(eventId, body);
      const shape = (row: typeof before): Record<string, unknown> => ({
        title: row.title,
        start: row.startLocal,
        end: row.endLocal,
        location: row.location,
      });
      RequestContext.auditNote({
        resourceId: after.id,
        resourceName: after.title,
        changes: diffChanges(shape(before), shape(after)),
        details: { owner: writer.access.ownerName, calendarId, scope: body.scope },
      });
    });
    return this.view(calendarId, eventId);
  }

  @Audit({ action: "calendar.event.delete", category: "calendar", resourceType: "calendar_event" })
  @Delete(":calendarId/events/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Endpoint({
    operationId: "deleteSharedCalendarEvent",
    summary:
      "Delete an event of a shared calendar that may be edited, or with scope `this` one occurrence",
    status: HttpStatus.NO_CONTENT,
    errors: [...WRITE_ERRORS],
  })
  async remove(
    @Param("calendarId", { schema: idParam }) calendarId: string,
    @Param("id", { schema: idParam }) eventId: string,
    @Query({ schema: DeleteQuery }) query: z.output<typeof DeleteQuery>,
  ): Promise<void> {
    await this.write(calendarId, async (writer) => {
      const row = await writer.remove(eventId, query);
      RequestContext.auditNote({
        resourceId: row.id,
        resourceName: row.title,
        details: { owner: writer.access.ownerName, calendarId, scope: query.scope },
      });
    });
  }
}
