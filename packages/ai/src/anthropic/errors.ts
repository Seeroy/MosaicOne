import {
  APIConnectionError as MessagesConnectionError,
  APIConnectionTimeoutError as MessagesTimeoutError,
  APIError as MessagesError,
} from "@anthropic-ai/sdk";
import { APIConnectionError, APIConnectionTimeoutError, APIError } from "openai";
import { z } from "zod";

// the status each type of the Messages API stands for, needed for errors sent inside a stream
const STATUS_OF_TYPE: ReadonlyMap<string, number> = new Map([
  ["invalid_request_error", 400],
  ["authentication_error", 401],
  ["billing_error", 402],
  ["permission_error", 403],
  ["not_found_error", 404],
  ["request_too_large", 413],
  ["rate_limit_error", 429],
  ["api_error", 500],
  ["timeout_error", 504],
  ["overloaded_error", 529],
]);

const SPEND_CODES: ReadonlySet<string> = new Set([
  "enforced_spend_limit_reached",
  "contract_spend_limit_reached",
  "linked_organization_spend_limit_reached",
]);

// a refusal for money may come as an ordinary bad request, told apart only by its words
const NO_MONEY = /credit balance|spend(ing)? limit|usage limits/i;
const TOO_LONG = /prompt is too long|context (window|length)/i;

const BodySchema = z.object({
  error: z.object({
    type: z.string().optional().catch(undefined),
    message: z.string().optional().catch(undefined),
  }),
});

interface Reading {
  status: number;
  code: string;
}

function readingOf(status: number, errorCode: string, type: string, message: string): Reading {
  const spent = SPEND_CODES.has(errorCode) || type === "billing_error";
  if (spent || status === 402 || (status === 400 && NO_MONEY.test(message)))
    return { status: 402, code: errorCode || "billing_error" };
  if (status === 413 || (status === 400 && TOO_LONG.test(message)))
    return { status, code: "context_length_exceeded" };
  return { status, code: errorCode || type };
}

/** mapped to OpenAI errors so codes, retries and Retry-After work the same */
export function asProviderError(error: unknown): unknown {
  if (error instanceof MessagesTimeoutError) return new APIConnectionTimeoutError();
  if (error instanceof MessagesConnectionError) {
    const { cause } = error;
    return new APIConnectionError(cause instanceof Error ? { cause } : {});
  }
  if (!(error instanceof MessagesError)) return error;
  const body = BodySchema.safeParse(error.error);
  const type = error.type ?? (body.success ? body.data.error.type : undefined) ?? "";
  const message = (body.success ? body.data.error.message : undefined) ?? error.message;
  const status: number = error.status ?? STATUS_OF_TYPE.get(type) ?? 500;
  const reading = readingOf(status, error.errorCode ?? "", type, message);
  return APIError.generate(
    reading.status,
    { error: { message, type, code: reading.code } },
    message,
    error.headers ?? new Headers(),
  );
}
