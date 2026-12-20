import { z } from "zod";

const MAX_REQUEST_BYTES = 1024 * 1024;
const DEFAULT_RESPONSE_BYTES = 5 * 1024 * 1024;
const MAX_RESPONSE_BYTES = 15 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_TIMEOUT_MS = 30_000;

/** `ctx.http.fetch` as it travels to the core, bodies as base64 so it fits the RPC of a host */
export const OutboundRequestSchema = z.object({
  url: z.string().max(8000),
  method: z.enum(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"]).default("GET"),
  headers: z.record(z.string().max(100), z.string().max(4000)).default({}),
  body: z
    .base64()
    .max(Math.ceil(MAX_REQUEST_BYTES / 3) * 4)
    .optional(),
  timeoutMs: z.number().int().min(1).max(MAX_TIMEOUT_MS).default(DEFAULT_TIMEOUT_MS),
  maxBytes: z.number().int().min(1).max(MAX_RESPONSE_BYTES).default(DEFAULT_RESPONSE_BYTES),
});

export type OutboundRequest = z.output<typeof OutboundRequestSchema>;

export const OutboundAnswerSchema = z.object({
  status: z.number().int(),
  url: z.string(),
  headers: z.record(z.string(), z.string()),
  body: z.base64(),
});

export type OutboundAnswer = z.output<typeof OutboundAnswerSchema>;
