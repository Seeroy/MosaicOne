import {
  type CapabilityOverrides,
  CapabilityOverridesSchema,
  DetectedModelSchema,
  effectiveCapabilities,
  effectiveTraits,
  type ListPrices,
} from "@mosaic/ai";
import { type RoleBody } from "./ai-settings.bodies.ts";
import type { AiAssignment, AiFallback, AiProvider, Prisma } from "@mosaic/db";

export function mergeOverrides(
  current: CapabilityOverrides,
  change: NonNullable<RoleBody["capabilityOverrides"]> | undefined,
): CapabilityOverrides {
  const merged: CapabilityOverrides = { ...current };
  for (const key of ["vision", "search", "pdf", "audio", "tools", "reasoning"] as const) {
    const value = change?.[key];
    if (value === undefined) continue;
    if (value === null) delete merged[key];
    else merged[key] = value;
  }
  const window = change?.contextTokens;
  if (window === null) delete merged.contextTokens;
  else if (window !== undefined) merged.contextTokens = window;
  return merged;
}

type RoleRow = Pick<
  AiAssignment,
  | "role"
  | "providerId"
  | "model"
  | "detected"
  | "overrides"
  | "thinking"
  | "dailyLimit"
  | "priceInputPerM"
  | "priceCachedPerM"
  | "priceOutputPerM"
  | "pricePerMinute"
  | "priceCurrency"
> & {
  /** answered by a key of the administrator */
  shared: boolean;
  provider: Pick<AiProvider, "name" | "kind">;
  fallbacks: ReadonlyArray<
    Pick<AiFallback, "providerId" | "model"> & { provider: Pick<AiProvider, "name"> }
  >;
};

const decimal = (value: Prisma.Decimal | null): number | null =>
  value === null ? null : value.toNumber();

/** What the model list of the provider, or the kind itself, says the model costs */
const listed = (prices: ListPrices | undefined) =>
  prices
    ? {
        inputPerM: prices.inputPerM,
        outputPerM: prices.outputPerM,
        perMinute: prices.perSecond === undefined ? null : prices.perSecond * 60,
        currency: prices.currency ?? "USD",
        asOf: prices.asOf ?? null,
      }
    : null;

export const viewRole = (row: RoleRow) => {
  const detected = DetectedModelSchema.parse(row.detected);
  const overrides = CapabilityOverridesSchema.parse(row.overrides);
  return {
    role: row.role,
    shared: row.shared,
    providerId: row.providerId,
    providerName: row.provider.name,
    model: row.model,
    detected,
    overrides: {
      vision: overrides.vision ?? null,
      search: overrides.search ?? null,
      pdf: overrides.pdf ?? null,
      audio: overrides.audio ?? null,
      tools: overrides.tools ?? null,
      reasoning: overrides.reasoning ?? null,
      contextTokens: overrides.contextTokens ?? null,
    },
    effective: {
      ...effectiveCapabilities(detected, overrides),
      ...effectiveTraits(detected, overrides),
    },
    fallbacks: row.fallbacks.map((fallback) => ({
      providerId: fallback.providerId,
      providerName: fallback.provider.name,
      model: fallback.model,
    })),
    thinking: row.thinking,
    dailyLimit: row.dailyLimit,
    prices: {
      inputPerM: decimal(row.priceInputPerM),
      cachedPerM: decimal(row.priceCachedPerM),
      outputPerM: decimal(row.priceOutputPerM),
      perMinute: decimal(row.pricePerMinute),
      currency: row.priceCurrency === "RUB" ? ("RUB" as const) : ("USD" as const),
    },
    listedPrices: listed(detected.prices),
  };
};
