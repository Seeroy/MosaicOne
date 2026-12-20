import Anthropic from "@anthropic-ai/sdk";
import type { Connection } from "../adapter.ts";

/** `sdk`: as Anthropic takes it; the other two are what endpoints copying the Messages API expect */
export type MessagesAuth = "sdk" | "x-api-key" | "bearer";

// the version those endpoints copied, the newer one the SDK sends by default is Anthropic's own
const COMPATIBLE_VERSION = "2023-06-01";

const headersFor = (auth: MessagesAuth, apiKey: string): Record<string, string | null> => ({
  "anthropic-version": COMPATIBLE_VERSION,
  ...(auth === "x-api-key" && { "x-api-key": apiKey, authorization: null }),
});

// the SDK adds /v1 itself, while addresses are often written with it
const apiRoot = (baseUrl: string): string => baseUrl.replace(/\/+$/, "").replace(/\/v1$/, "");

export const messagesClient = (
  connection: Connection,
  auth: MessagesAuth,
  maxRetries: number,
): Anthropic =>
  new Anthropic({
    apiKey: connection.apiKey,
    baseURL: apiRoot(connection.baseUrl),
    fetch: connection.fetch,
    timeout: connection.timeoutMs,
    maxRetries,
    // neither request bodies nor headers may reach the log or a tracer
    logLevel: "off",
    openTelemetry: false,
    ...(auth !== "sdk" && { defaultHeaders: headersFor(auth, connection.apiKey) }),
  });
