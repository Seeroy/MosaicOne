import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const LinkErrors = defineErrorCodes({
  LINK_SELF: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "A record cannot be linked to itself",
  },
  LINK_LIMIT: {
    status: HttpStatus.CONFLICT,
    title: "The record has as many links as it can have",
  },
  LINK_SOURCE_FAILED: {
    status: HttpStatus.SERVICE_UNAVAILABLE,
    title: "The module of the record did not answer",
  },
});
