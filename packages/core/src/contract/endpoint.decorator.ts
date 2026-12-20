import {
  applyDecorators,
  HttpCode,
  type HttpStatus,
  SerializeOptions,
  SetMetadata,
} from "@nestjs/common";
import { ApiOperation } from "@nestjs/swagger";
import type { z } from "zod";
import type { ErrorCode } from "../errors/error-catalog.ts";

export const ENDPOINT_CONTRACT = Symbol("ENDPOINT_CONTRACT");

export interface EndpointContract {
  /** lowerCamelCase, becomes the SDK function and query hook name */
  operationId: string;
  summary: string;
  description?: string;
  /** defaults to 201 for POST and 200 otherwise */
  status?: HttpStatus;
  /** named Zod schema, omit only for 204, a 302 redirect or a binary response */
  response?: z.ZodType;
  /** raw bytes instead of JSON, e.g. an image the browser loads by URL */
  binary?: { contentType: string };
  /** errors besides validation, documented in OpenAPI */
  errors?: readonly ErrorCode[];
}

/** the response is validated and stripped of unknown keys */
export function Endpoint(contract: EndpointContract): MethodDecorator {
  if (!/^[a-z][A-Za-z0-9]*$/.test(contract.operationId)) {
    throw new Error(`operationId ${contract.operationId} must be lowerCamelCase`);
  }
  return applyDecorators(
    SetMetadata(ENDPOINT_CONTRACT, contract),
    ApiOperation({
      operationId: contract.operationId,
      summary: contract.summary,
      ...(contract.description !== undefined && { description: contract.description }),
    }),
    ...(contract.status === undefined ? [] : [HttpCode(contract.status)]),
    ...(contract.response === undefined ? [] : [SerializeOptions({ schema: contract.response })]),
  );
}
