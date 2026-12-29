import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const ProjectErrors = defineErrorCodes({
  PROJECT_TAG_TAKEN: {
    status: HttpStatus.CONFLICT,
    title: "Another project has this tag",
  },
});
