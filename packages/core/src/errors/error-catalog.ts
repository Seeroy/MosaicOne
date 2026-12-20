import { HttpStatus } from "@nestjs/common";

declare const errorCodeBrand: unique symbol;

/** only codes from defineErrorCodes pass the type checker */
export type ErrorCode<Code extends string = string> = Code & { readonly [errorCodeBrand]: true };

export interface ErrorDefinition {
  status: HttpStatus;
  /** English fallback, clients translate by code */
  title: string;
}

const catalog = new Map<string, ErrorDefinition>();

/** Codes become the ProblemDetails.code enum, so the frontend gets a typed list to translate */
export function defineErrorCodes<const Codes extends Record<string, ErrorDefinition>>(
  codes: Codes,
): { readonly [Code in keyof Codes & string]: ErrorCode<Code> } {
  for (const [code, definition] of Object.entries(codes)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(code)) {
      throw new Error(`Error code ${code} must be UPPER_SNAKE_CASE`);
    }
    const existing = catalog.get(code);
    if (
      existing &&
      (existing.status !== definition.status || existing.title !== definition.title)
    ) {
      throw new Error(`Error code ${code} is already defined with a different meaning`);
    }
    catalog.set(code, definition);
  }
  return Object.fromEntries(Object.keys(codes).map((code) => [code, code])) as {
    readonly [Code in keyof Codes & string]: ErrorCode<Code>;
  };
}

export function errorDefinition(code: ErrorCode): ErrorDefinition {
  const definition = catalog.get(code);
  if (!definition) throw new Error(`Error code ${code} is not registered`);
  return definition;
}

export function registeredErrorCodes(): string[] {
  return [...catalog.keys()].toSorted();
}

export const CommonErrors = defineErrorCodes({
  BAD_REQUEST: { status: HttpStatus.BAD_REQUEST, title: "Bad request" },
  VALIDATION_FAILED: { status: HttpStatus.BAD_REQUEST, title: "Validation failed" },
  UNAUTHENTICATED: { status: HttpStatus.UNAUTHORIZED, title: "Authentication required" },
  FORBIDDEN: { status: HttpStatus.FORBIDDEN, title: "Forbidden" },
  ADMIN_REQUIRED: {
    status: HttpStatus.FORBIDDEN,
    title: "Only the administrator may do this",
  },
  REAUTH_REQUIRED: {
    status: HttpStatus.FORBIDDEN,
    title: "Confirm it is you: enter a code again",
  },
  MODULE_DISABLED: {
    status: HttpStatus.FORBIDDEN,
    title: "This module is switched off",
  },
  NOT_FOUND: { status: HttpStatus.NOT_FOUND, title: "Not found" },
  METHOD_NOT_ALLOWED: { status: HttpStatus.METHOD_NOT_ALLOWED, title: "Method not allowed" },
  CONFLICT: { status: HttpStatus.CONFLICT, title: "Conflict" },
  PAYLOAD_TOO_LARGE: { status: HttpStatus.PAYLOAD_TOO_LARGE, title: "Payload too large" },
  UNSUPPORTED_MEDIA_TYPE: {
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    title: "Unsupported media type",
  },
  RATE_LIMITED: { status: HttpStatus.TOO_MANY_REQUESTS, title: "Too many requests" },
  INTERNAL: { status: HttpStatus.INTERNAL_SERVER_ERROR, title: "Internal server error" },
  SERVICE_UNAVAILABLE: { status: HttpStatus.SERVICE_UNAVAILABLE, title: "Service unavailable" },
});
