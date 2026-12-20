import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const DraftErrors = defineErrorCodes({
  DRAFT_NOT_PENDING: {
    status: HttpStatus.CONFLICT,
    title: "This draft is no longer waiting for a decision",
  },
  MODULE_INACTIVE: { status: HttpStatus.CONFLICT, title: "The module is not running" },
  MODULE_ACTION_FAILED: {
    status: HttpStatus.CONFLICT,
    title: "The module could not carry this out",
  },
});
