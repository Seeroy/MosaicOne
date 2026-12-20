import { AppError, defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const ExtensionErrors = defineErrorCodes({
  SKILL_INVALID: { status: HttpStatus.BAD_REQUEST, title: "This is not a valid skill" },
  SKILL_TOO_LARGE: { status: HttpStatus.PAYLOAD_TOO_LARGE, title: "The skill is too large" },
  SKILL_SOURCE_UNAVAILABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The skill could not be downloaded",
  },
  SKILL_NOT_UPDATABLE: {
    status: HttpStatus.CONFLICT,
    title: "A skill from a file is updated by uploading it again",
  },
  EXTENSION_CHANGED: {
    status: HttpStatus.CONFLICT,
    title: "The extension changed after the card was shown",
  },
  MCP_REGISTRY_UNAVAILABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The registry of MCP servers does not answer",
  },
  MCP_NOT_RUNNABLE: { status: HttpStatus.BAD_REQUEST, title: "The hub cannot run this server" },
  MCP_ONLY_REMOTE_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may only connect servers that run elsewhere",
  },
  EXTENSION_RUNTIME_MISSING: {
    status: HttpStatus.CONFLICT,
    title: "The machine of the hub lacks a runtime this extension needs",
  },
  MCP_CHECK_STALLED: {
    status: HttpStatus.GATEWAY_TIMEOUT,
    title: "The connection check did not finish",
  },
  MCP_CHECK_FAILED: {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    title: "The hub failed to check the connection",
  },
  MCP_ADDRESS_REJECTED: {
    status: HttpStatus.BAD_REQUEST,
    title: "This server address is not allowed",
  },
  MCP_OAUTH_FAILED: {
    status: HttpStatus.BAD_GATEWAY,
    title: "Signing in to the MCP server failed",
  },
  EXTENSION_LIMIT: {
    status: HttpStatus.CONFLICT,
    title: "No more extensions of this kind can be added",
  },
});

export const skillInvalid = (detail: string): AppError =>
  new AppError(ExtensionErrors.SKILL_INVALID, { detail });
