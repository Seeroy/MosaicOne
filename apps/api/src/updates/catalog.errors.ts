import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const CatalogErrors = defineErrorCodes({
  MODULE_CATALOG_UNAVAILABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The package could not be downloaded from the catalog",
  },
});
