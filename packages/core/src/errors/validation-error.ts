import type { StandardSchemaV1 } from "@standard-schema/spec";
import { AppError } from "./app-error.ts";
import { CommonErrors } from "./error-catalog.ts";

const pathToString = (path: StandardSchemaV1.Issue["path"]): string =>
  (path ?? [])
    .map((segment) => (typeof segment === "object" ? segment.key : segment))
    .map(String)
    .join(".");

export function validationError(issues: readonly StandardSchemaV1.Issue[]): AppError {
  return new AppError(CommonErrors.VALIDATION_FAILED, {
    errors: issues.map((issue) => ({ path: pathToString(issue.path), message: issue.message })),
  });
}

/** A validation failure of one field, for checks a schema cannot make */
export const fieldError = (path: string, message: string): AppError =>
  new AppError(CommonErrors.VALIDATION_FAILED, { errors: [{ path, message }] });
