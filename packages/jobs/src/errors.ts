import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const JobErrors = defineErrorCodes({
  JOB_LIMIT_REACHED: {
    status: HttpStatus.CONFLICT,
    title: "The number of jobs has reached the limit",
  },
  JOB_ALREADY_RUNNING: {
    status: HttpStatus.CONFLICT,
    title: "This job is already running or waiting to run",
  },
  // written on a run that was going when the worker stopped; it is never an answer to a request
  JOB_INTERRUPTED: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    title: "The run was interrupted before it finished",
  },
});
