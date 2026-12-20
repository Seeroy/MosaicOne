import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const BackgroundErrors = defineErrorCodes({
  BACKGROUND_LIMIT_REACHED: {
    status: HttpStatus.CONFLICT,
    title: "Too many background tasks are unfinished",
  },
  BACKGROUND_FINISHED: {
    status: HttpStatus.CONFLICT,
    title: "This background task has already ended",
  },
});
