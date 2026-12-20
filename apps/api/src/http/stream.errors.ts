import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const StreamErrors = defineErrorCodes({
  STREAM_LIMIT_REACHED: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "Too many open live connections for this account",
  },
});
