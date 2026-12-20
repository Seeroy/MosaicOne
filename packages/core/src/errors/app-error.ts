import { HttpException } from "@nestjs/common";
import { type ErrorCode, errorDefinition } from "./error-catalog.ts";
import type { FieldError, ProblemParams } from "./problem-details.ts";

export interface AppErrorOptions {
  /** shown to clients, no secrets or internals */
  detail?: string;
  params?: ProblemParams;
  errors?: FieldError[];
  cause?: unknown;
}

/** Status and title come from the catalog, so a code always means the same HTTP answer */
export class AppError extends HttpException {
  readonly code: ErrorCode;
  readonly detail: string | undefined;
  readonly params: ProblemParams | undefined;
  readonly errors: FieldError[] | undefined;

  constructor(code: ErrorCode, options: AppErrorOptions = {}) {
    const definition = errorDefinition(code);
    super(options.detail ?? definition.title, definition.status, { cause: options.cause });
    this.code = code;
    this.detail = options.detail;
    this.params = options.params;
    this.errors = options.errors;
  }
}
