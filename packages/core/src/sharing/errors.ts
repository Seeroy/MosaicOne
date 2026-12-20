import { HttpStatus } from "@nestjs/common";
import { defineErrorCodes } from "../errors/error-catalog.ts";

export const ShareErrors = defineErrorCodes({
  SHARE_READ_ONLY: {
    status: HttpStatus.FORBIDDEN,
    title: "What was shared with you may only be read",
  },
  SHARE_ALREADY_GIVEN: {
    status: HttpStatus.CONFLICT,
    title: "This person has it or was offered it already",
  },
  SHARE_WITH_SELF: { status: HttpStatus.BAD_REQUEST, title: "Sharing takes another person" },
  SHARE_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    title: "The one who offered it cannot share it right now",
  },
});
