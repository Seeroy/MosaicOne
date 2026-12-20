import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const AccountErrors = defineErrorCodes({
  REGISTRATION_CLOSED: {
    status: HttpStatus.CONFLICT,
    title: "Registration is closed",
  },
  INVITE_INVALID: {
    status: HttpStatus.GONE,
    title: "The invitation no longer works",
  },
  ACCOUNT_IS_ADMINISTRATOR: {
    status: HttpStatus.CONFLICT,
    title: "An administrator cannot be blocked",
  },
  ACCOUNT_IS_LAST_ADMINISTRATOR: {
    status: HttpStatus.CONFLICT,
    title: "The last administrator cannot be deleted",
  },
  ACCOUNT_ADMINISTRATOR_KEPT: {
    status: HttpStatus.CONFLICT,
    title: "An administrator account is not deleted by another administrator",
  },
  ACCOUNT_DELETE_CONFIRMATION: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The confirmation does not match",
  },
  /** kept on the runs of jobs that were waiting when their account was blocked */
  ACCOUNT_BLOCKED: {
    status: HttpStatus.FORBIDDEN,
    title: "The account is blocked",
  },
});
