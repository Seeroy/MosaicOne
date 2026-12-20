import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const CaptureErrors = defineErrorCodes({
  CAPTURE_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    title: "There is nowhere to save this",
  },
  CAPTURE_FAILED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The record was not saved",
  },
  ACTION_FAILED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The action was not carried out",
  },
});
