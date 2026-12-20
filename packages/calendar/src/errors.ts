import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const CalendarErrors = defineErrorCodes({
  CALENDAR_LIMIT_REACHED: {
    status: HttpStatus.CONFLICT,
    title: "The number of calendars has reached the limit",
  },
  CALENDAR_LAST_ONE: {
    status: HttpStatus.CONFLICT,
    title: "The last calendar cannot be deleted",
  },
  CALENDAR_RANGE_TOO_WIDE: {
    status: HttpStatus.BAD_REQUEST,
    title: "The requested period is too long",
  },
  CALENDAR_LAYER_READ_ONLY: {
    status: HttpStatus.CONFLICT,
    title: "The items of this calendar layer cannot be moved or resized",
  },
  CALENDAR_LAYER_FAILED: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The module behind a calendar layer failed",
  },
  CALENDAR_DEFAULT_NOT_SHAREABLE: {
    status: HttpStatus.CONFLICT,
    title: "The default calendar cannot be shared",
  },
  CALENDAR_SHARED_NOT_DEFAULT: {
    status: HttpStatus.CONFLICT,
    title: "A calendar that is shared cannot be the default one",
  },
  CALENDAR_EVENT_LIMIT_REACHED: {
    status: HttpStatus.CONFLICT,
    title: "The number of events has reached the limit",
  },
});
