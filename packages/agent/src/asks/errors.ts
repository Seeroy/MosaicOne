import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const AskErrors = defineErrorCodes({
  ASK_NOT_WAITING: {
    status: HttpStatus.CONFLICT,
    title: "This question is no longer waiting for an answer",
  },
  ASK_ANSWER_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The answer is not what the question takes",
  },
  ASK_NOTHING_FOUND: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "There was nothing to record in the answer",
  },
  ASK_INTAKE_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    title: "The module that would record this is not active",
  },
});
