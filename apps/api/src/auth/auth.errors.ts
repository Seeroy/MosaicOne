import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const AuthErrors = defineErrorCodes({
  LOGIN_CHALLENGE_EXPIRED: {
    status: HttpStatus.GONE,
    title: "The sign-in request expired",
  },
  LOGIN_CHALLENGE_DENIED: {
    status: HttpStatus.FORBIDDEN,
    title: "The sign-in request was declined",
  },
  STEP_UP_REQUIRED: {
    status: HttpStatus.FORBIDDEN,
    title: "A second-factor code is required",
  },
  TOTP_CODE_INVALID: {
    status: HttpStatus.UNAUTHORIZED,
    title: "The code is wrong or already used",
  },
  TOTP_ALREADY_ENABLED: {
    status: HttpStatus.CONFLICT,
    title: "The second factor is already on",
  },
  TOTP_NOT_SET_UP: {
    status: HttpStatus.CONFLICT,
    title: "The second factor is not set up",
  },
  TOTP_TOO_MANY_ATTEMPTS: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "Too many wrong codes",
  },
  TOKEN_SCOPE_DENIED: {
    status: HttpStatus.FORBIDDEN,
    title: "The token does not allow this",
  },
  MINI_APP_DISABLED: {
    status: HttpStatus.FORBIDDEN,
    title: "The Mini App is switched off",
  },
  LOGIN_ORIGIN_REJECTED: {
    status: HttpStatus.FORBIDDEN,
    title: "The request came from an untrusted origin",
  },
});
