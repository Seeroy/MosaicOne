import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const InstallRequestErrors = defineErrorCodes({
  MODULE_INSTALL_REQUEST_GONE: {
    status: HttpStatus.CONFLICT,
    title: "The install request was answered, withdrawn or has expired",
  },
  MODULE_INSTALL_REQUEST_STALE: {
    status: HttpStatus.CONFLICT,
    title: "The installed module changed after the request was made",
  },
});
