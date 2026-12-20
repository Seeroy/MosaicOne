import type { ModelCapabilities, ProviderModel } from "@mosaic/sdk";
import { z } from "zod";
import type { Prices } from "./cost.ts";

/** `prices`: what the model list of the provider publishes, for a request that reports no cost */
export type ModelOption = ProviderModel & {
  prices?: ListPrices | undefined;
  /** a model that only speaks, where the provider says so and the name does not */
  speaks?: boolean | undefined;
};

/** Prices as a model list publishes them, and as they are kept in the database beside the model */
export type ListPrices = Pick<Prices, "inputPerM" | "cachedPerM" | "outputPerM"> & {
  currency?: Prices["currency"];
  perSecond?: number | undefined;
  /** the day the hub read what these prices rest on, where part of it is written into the core */
  asOf?: string | undefined;
};

/** undefined follows detection, a set flag survives model list refreshes */
export interface CapabilityOverrides {
  vision?: boolean | undefined;
  search?: boolean | undefined;
  pdf?: boolean | undefined;
  audio?: boolean | undefined;
  tools?: boolean | undefined;
  reasoning?: boolean | undefined;
  contextTokens?: number | undefined;
}

/** What else is known about a model; null: nobody says, and the owner can */
export interface ModelTraits {
  tools: boolean | null;
  reasoning: boolean | null;
  contextTokens: number | null;
}

/** What detection stores on a role: the capabilities and the traits, both from provider data or a guess */
export type DetectedModel = ModelCapabilities & ModelTraits & { prices?: ListPrices | undefined };

const price = z.number().nonnegative().nullable();

const ListPricesSchema = z
  .object({
    inputPerM: price,
    cachedPerM: price,
    outputPerM: price,
    currency: z.enum(["USD", "RUB"]).optional(),
    perSecond: z.number().nonnegative().optional(),
    asOf: z.iso.date().optional(),
  })
  .optional()
  .catch(undefined);

const known = z.boolean().nullable().catch(null);

export const DetectedModelSchema = z
  .object({
    vision: z.boolean().catch(false),
    search: z.boolean().catch(false),
    pdf: z.boolean().catch(false),
    audio: z.boolean().catch(false),
    tools: known,
    reasoning: known,
    contextTokens: z.number().int().positive().nullable().catch(null),
    prices: ListPricesSchema,
  })
  .catch({
    vision: false,
    search: false,
    pdf: false,
    audio: false,
    tools: null,
    reasoning: null,
    contextTokens: null,
  });

/** A model list as it is kept in the database; entries that do not read are dropped with the whole list */
export const CachedModelsSchema = z
  .array(
    z.object({
      id: z.string(),
      vision: z.boolean(),
      search: z.boolean(),
      pdf: z.boolean(),
      audio: z.boolean(),
      tools: z.boolean().nullable(),
      stt: z.boolean(),
      reasoning: z.boolean().nullable().catch(null),
      contextTokens: z.number().nullable().catch(null),
      prices: ListPricesSchema,
      speaks: z.boolean().optional().catch(undefined),
    }),
  )
  .catch([]);

export const detectedOf = (model: ModelOption): DetectedModel => ({
  vision: model.vision,
  search: model.search,
  pdf: model.pdf,
  audio: model.audio,
  tools: model.tools,
  reasoning: model.reasoning ?? null,
  contextTokens: model.contextTokens ?? null,
  ...(model.prices && { prices: model.prices }),
});

/** owner value, else detected; unknown models take tools */
export function effectiveTraits(
  detected: Partial<ModelTraits>,
  overrides: CapabilityOverrides = {},
): { tools: boolean; reasoning: boolean | null; contextTokens: number | null } {
  return {
    tools: overrides.tools ?? detected.tools ?? true,
    reasoning: overrides.reasoning ?? detected.reasoning ?? null,
    contextTokens: overrides.contextTokens ?? detected.contextTokens ?? null,
  };
}

export const CAPABILITY_KEYS = [
  "vision",
  "search",
  "pdf",
  "audio",
] as const satisfies ReadonlyArray<keyof ModelCapabilities>;

export const CapabilityOverridesSchema = z
  .object({
    vision: z.boolean().optional(),
    search: z.boolean().optional(),
    pdf: z.boolean().optional(),
    audio: z.boolean().optional(),
    tools: z.boolean().optional(),
    reasoning: z.boolean().optional(),
    contextTokens: z.number().int().positive().optional(),
  })
  .catch({});

/** detected (provider data or a guess by name) with the owner's switches on top */
export function effectiveCapabilities(
  detected: ModelCapabilities,
  overrides: CapabilityOverrides = {},
): ModelCapabilities {
  return {
    vision: overrides.vision ?? detected.vision,
    search: overrides.search ?? detected.search,
    pdf: overrides.pdf ?? detected.pdf,
    audio: overrides.audio ?? detected.audio,
  };
}

/** Provider flags from the stored options, the set is defined by the adapter */
export type ProviderOptions = Record<string, boolean>;
export const ProviderOptionsSchema = z.record(z.string(), z.boolean()).catch({});
/** The strings of a connection as stored */
export const ProviderParamsSchema = z.record(z.string(), z.string()).catch({});
