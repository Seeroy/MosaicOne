import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { HttpAdapterHost } from "@nestjs/core";
import { RequestContext } from "../context/request-context.ts";
import { AppError } from "./app-error.ts";
import { CommonErrors, type ErrorCode, errorDefinition } from "./error-catalog.ts";
import { ModuleProblem, ModuleProblemErrors } from "./module-problem.ts";
import type { ProblemDetails } from "./problem-details.ts";

const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: CommonErrors.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: CommonErrors.UNAUTHENTICATED,
  [HttpStatus.FORBIDDEN]: CommonErrors.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: CommonErrors.NOT_FOUND,
  [HttpStatus.METHOD_NOT_ALLOWED]: CommonErrors.METHOD_NOT_ALLOWED,
  [HttpStatus.CONFLICT]: CommonErrors.CONFLICT,
  [HttpStatus.PAYLOAD_TOO_LARGE]: CommonErrors.PAYLOAD_TOO_LARGE,
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: CommonErrors.UNSUPPORTED_MEDIA_TYPE,
  [HttpStatus.TOO_MANY_REQUESTS]: CommonErrors.RATE_LIMITED,
  [HttpStatus.SERVICE_UNAVAILABLE]: CommonErrors.SERVICE_UNAVAILABLE,
};

// body-parser errors are plain objects with `status`
const isHttpLikeError = (value: unknown): value is { status: number; expose?: boolean } =>
  typeof value === "object" &&
  value !== null &&
  "status" in value &&
  typeof value.status === "number" &&
  value.status >= 400 &&
  value.status < 600;

/** Unexpected errors are logged, never returned: they may contain SQL, paths or secrets */
@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger("HttpError");

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly onProblem?: (code: string) => void,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const http = host.switchToHttp();
    const request: unknown = http.getRequest();
    const response: unknown = http.getResponse();

    const problem = this.toProblem(exception);
    // statistics take catalog codes only: a code of a module would name the module
    this.onProblem?.(
      exception instanceof ModuleProblem ? ModuleProblemErrors.MODULE_ACTION_FAILED : problem.code,
    );
    problem.instance = httpAdapter.getRequestUrl(request);
    const requestId = RequestContext.requestId();
    if (requestId !== undefined) problem.requestId = requestId;
    if (problem.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `${httpAdapter.getRequestMethod(request)} ${problem.instance}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    const retryAfter = problem.params?.["retryAfterSeconds"];
    if (typeof retryAfter === "number")
      httpAdapter.setHeader(response, "Retry-After", String(retryAfter));
    httpAdapter.setHeader(response, "Content-Type", "application/problem+json");
    httpAdapter.reply(response, problem, problem.status);
  }

  private toProblem(exception: unknown): ProblemDetails {
    if (exception instanceof ModuleProblem) {
      return {
        type: "about:blank",
        title: exception.texts.en.title,
        status: exception.getStatus(),
        code: exception.code,
        params: exception.params,
        texts: exception.texts,
      };
    }
    if (exception instanceof AppError) {
      const definition = errorDefinition(exception.code);
      return {
        type: "about:blank",
        title: definition.title,
        status: definition.status,
        code: exception.code,
        ...(exception.detail !== undefined && { detail: exception.detail }),
        ...(exception.params !== undefined && { params: exception.params }),
        ...(exception.errors !== undefined && { errors: exception.errors }),
      };
    }

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : isHttpLikeError(exception)
          ? exception.status
          : HttpStatus.INTERNAL_SERVER_ERROR;
    const code = CODE_BY_STATUS[status] ?? CommonErrors.INTERNAL;
    const definition = errorDefinition(code);
    return {
      type: "about:blank",
      title: definition.title,
      // unknown statuses become 500, clients only see catalog codes
      status: code === CommonErrors.INTERNAL ? HttpStatus.INTERNAL_SERVER_ERROR : status,
      code,
    };
  }
}
