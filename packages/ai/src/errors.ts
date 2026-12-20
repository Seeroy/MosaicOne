import { AppError, defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";
import { APIConnectionError, APIConnectionTimeoutError, APIError } from "openai";
import { EndpointRejectedError } from "./endpoint-guard.ts";

export const AiErrors = defineErrorCodes({
  AI_NOT_CONFIGURED: {
    status: HttpStatus.CONFLICT,
    title: "No AI provider is set up for this role",
  },
  AI_PROVIDER_AUTH: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The AI provider rejected the API key",
  },
  AI_PROVIDER_QUOTA: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The AI provider has no balance or quota left",
  },
  AI_PROVIDER_RATE_LIMIT: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "The AI provider limited the requests",
  },
  AI_PROVIDER_REJECTED: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The AI provider rejected the request",
  },
  AI_CONTEXT_TOO_LONG: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The request does not fit into the model",
  },
  AI_PROVIDER_REFUSED: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The model refused to answer",
  },
  AI_MODEL_NOT_FOUND: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The AI provider does not know this model",
  },
  AI_PROVIDER_UNAVAILABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The AI provider is unavailable",
  },
  AI_TIMEOUT: {
    status: HttpStatus.GATEWAY_TIMEOUT,
    title: "The AI provider did not answer in time",
  },
  AI_PROVIDER_KIND_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    title: "The module that adds this AI provider is not active",
  },
  AI_DISABLED: {
    status: HttpStatus.CONFLICT,
    title: "AI is switched off",
  },
  VOICE_TOO_LONG: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The recording is too long for the speech recognition",
  },
  VOICE_FORMAT_UNSUPPORTED: {
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    title: "The speech recognition does not take this audio format",
  },
  VOICE_SYNTHESIS_UNSUPPORTED: {
    status: HttpStatus.CONFLICT,
    title: "The provider of the voice role cannot speak",
  },
  AI_KEY_REQUIRED_FOR_ADDRESS: {
    status: HttpStatus.BAD_REQUEST,
    title: "A new provider address needs the API key again",
  },
  AI_ENDPOINT_REJECTED: {
    status: HttpStatus.BAD_REQUEST,
    title: "The AI endpoint address is not allowed",
  },
});

/** never headers or keys */
export function rawErrorDetails(error: unknown): string {
  if (error instanceof APIError) {
    return [
      `HTTP ${error.status ?? "-"}`,
      error.code ? `code: ${error.code}` : null,
      error.param ? `param: ${error.param}` : null,
      `message: ${error.message}`,
    ]
      .filter(Boolean)
      .join("\n");
  }
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/** raw text goes to `detail` only after redaction */
export function toAiError(
  error: unknown,
  redact: (text: string) => string = (text) => text,
): AppError {
  const detail = redact(rawErrorDetails(error));
  if (error instanceof AppError) return error;
  // the SDK wraps whatever its fetch threw; a refusal of the hub keeps its own code
  if (error instanceof APIConnectionError && error.cause instanceof AppError) return error.cause;
  if (error instanceof EndpointRejectedError)
    return new AppError(AiErrors.AI_ENDPOINT_REJECTED, { detail, cause: error });
  if (error instanceof APIConnectionTimeoutError)
    return new AppError(AiErrors.AI_TIMEOUT, { detail, cause: error });
  if (error instanceof APIConnectionError) {
    return new AppError(AiErrors.AI_PROVIDER_UNAVAILABLE, { detail, cause: error });
  }
  if (error instanceof APIError) {
    const options = { detail, cause: error };
    if (error.code === "context_length_exceeded")
      return new AppError(AiErrors.AI_CONTEXT_TOO_LONG, options);
    switch (error.status) {
      case 400:
        return new AppError(AiErrors.AI_PROVIDER_REJECTED, options);
      case 401:
      case 403:
        return new AppError(AiErrors.AI_PROVIDER_AUTH, options);
      case 402:
        return new AppError(AiErrors.AI_PROVIDER_QUOTA, options);
      case 404:
        return new AppError(AiErrors.AI_MODEL_NOT_FOUND, options);
      case 429:
        // OpenAI says "no money left" with the status of a rate limit
        return new AppError(
          error.code === "insufficient_quota"
            ? AiErrors.AI_PROVIDER_QUOTA
            : AiErrors.AI_PROVIDER_RATE_LIMIT,
          options,
        );
      default:
        return new AppError(AiErrors.AI_PROVIDER_UNAVAILABLE, options);
    }
  }
  return new AppError(AiErrors.AI_PROVIDER_UNAVAILABLE, { detail, cause: error });
}
