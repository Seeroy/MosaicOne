import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const WebErrors = defineErrorCodes({
  WEB_SOURCE_NAME_TAKEN: {
    status: HttpStatus.CONFLICT,
    title: "A source with this name already exists",
  },
  WEB_SOURCE_URL_REJECTED: {
    status: HttpStatus.BAD_REQUEST,
    title: "The feed address is not allowed",
  },
});
