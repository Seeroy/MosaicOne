import { type ProviderModel, THINKING_LEVELS } from "@mosaic/sdk";
import { z } from "zod";

// no key ever crosses the socket, the host asks the core to make the requests (ADR-0039)

const Extras = z.record(z.string(), z.json());

export const ProviderSpecSchema = z.object({
  id: z.string().max(80),
  label: z.string().min(1).max(80),
  baseUrl: z.string().max(300).nullable(),
  keysUrl: z.string().max(300).optional(),
  options: z
    .array(z.object({ key: z.string(), label: z.string(), hint: z.string() }))
    .max(16)
    .optional(),
  reportsCost: z.boolean(),
  costCurrency: z.enum(["USD", "RUB"]).optional(),
  limits: z
    .object({
      requestsPerMinute: z.number().int().positive().optional(),
      concurrency: z.number().int().positive().optional(),
    })
    .optional(),
  webSearch: z.enum(["openrouter", "deepseek", "options"]).optional(),
  billing: z.object({ unit: z.string().max(20), label: z.string().max(20) }).optional(),
  /** the request parameters, computed once: the hooks that make them take nothing but a flag */
  thinking: z
    .object({
      levels: z.array(z.enum(THINKING_LEVELS)),
      extras: z.partialRecord(z.enum(THINKING_LEVELS), Extras),
      replaysReasoning: z.boolean(),
    })
    .optional(),
  requestExtras: z.object({ base: Extras, byOption: z.record(z.string(), Extras) }).optional(),
  /** the headers of `authHeaders` with a placeholder where the key goes */
  authHeaders: z.record(z.string(), z.string().max(2000)).optional(),
  hooks: z.object({ listModels: z.boolean(), balance: z.boolean(), guessModel: z.boolean() }),
});
export type ProviderSpec = z.output<typeof ProviderSpecSchema>;

export const KEY_PLACEHOLDER = "{{mosaic.apiKey}}";

export const ProviderModelSchema = z.object({
  id: z.string().max(200),
  vision: z.boolean(),
  search: z.boolean(),
  pdf: z.boolean(),
  audio: z.boolean(),
  tools: z.boolean().nullable(),
  stt: z.boolean(),
  reasoning: z.boolean().nullable().optional(),
  contextTokens: z.number().int().positive().nullable().optional(),
});

export const providerModelOf = ({
  reasoning,
  contextTokens,
  ...model
}: z.output<typeof ProviderModelSchema>): ProviderModel => ({
  ...model,
  ...(reasoning !== undefined && { reasoning }),
  ...(contextTokens !== undefined && { contextTokens }),
});

export const ProviderBalanceSchema = z.object({
  lines: z.array(z.string().max(500)).max(20),
  available: z.boolean(),
});

export const HookNameSchema = z.enum(["listModels", "balance"]);
export type HookName = z.output<typeof HookNameSchema>;

/** What a hook is told of the connection; the address and the owner's switches, never the key */
export const HookConnectionSchema = z.object({
  baseUrl: z.string(),
  options: z.record(z.string(), z.boolean()),
  timeoutMs: z.number().int().positive(),
});
export type HookConnection = z.output<typeof HookConnectionSchema>;

const FetchRequestSchema = z.object({
  id: z.string(),
  url: z.string().max(2000),
  method: z.string().max(10),
  headers: z.record(z.string(), z.string()),
});
export type FetchRequest = z.output<typeof FetchRequestSchema>;

export const FetchAnswerSchema = z.union([
  z.object({
    status: z.number().int().min(200).max(599),
    contentType: z.string(),
    body: z.string(),
  }),
  z.object({ error: z.string() }),
]);
export type FetchAnswer = z.output<typeof FetchAnswerSchema>;

/** A hook either wants a request made or is done */
export const HookStepSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fetch"), session: z.string(), request: FetchRequestSchema }),
  z.object({ kind: z.literal("done"), result: z.unknown() }),
]);
export type HookStep = z.output<typeof HookStepSchema>;

/** The side of a host the core talks to about its providers */
export interface ProviderHost {
  providerStart(kind: string, hook: HookName, connection: HookConnection): Promise<HookStep>;
  providerResume(session: string, id: string, answer: FetchAnswer): Promise<HookStep>;
  providerGuess(kind: string, model: string): Promise<unknown>;
  providerBilled(kind: string, usage: object): Promise<unknown>;
}
