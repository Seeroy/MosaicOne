import type { Currency } from "@mosaic/sdk";
import type { CompletionUsage } from "openai/resources/completions";
import { z } from "zod";

export interface Prices {
  inputPerM: number | null;
  cachedPerM: number | null;
  outputPerM: number | null;
  /** what writing the prompt cache costs, where it is priced apart from input */
  cacheWritePerM?: number | null;
  /** other prices for a request whose whole prompt is longer than this many tokens */
  longPrompt?: { overTokens: number } & Omit<Prices, "longPrompt" | "peak">;
  /** what the prices are in; absent: US dollars */
  currency?: Currency | undefined;
  /** for a transcription priced by the length of the recording */
  perSecond?: number | null | undefined;
  /** for peak-hour tariffs: did the request fall into the peak */
  peak?: boolean;
}

/** What a call cost, in the currency the source names; the other one is filled in at the rate of the request */
export interface Charge {
  usd: number | null;
  rub: number | null;
}

export type Tariff = "peak" | "off-peak" | "mixed";

/** The unit a provider bills a request in: credits, roubles; the provider names it */
export type BillingUnit = string;

// cache and cost fields differ by provider and are missing from SDK types
const UsageExtrasSchema = z.object({
  // a field of another type is simply not counted, the others stay intact
  prompt_cache_hit_tokens: z.number().optional().catch(undefined),
  // part of prompt_tokens that was written to the cache, set by the Messages API adapter
  cache_write_tokens: z.number().optional().catch(undefined),
  cost: z.number().optional().catch(undefined),
  cost_usd: z.number().optional().catch(undefined),
  cost_rub: z.number().optional().catch(undefined),
});
export type ExtendedUsage = CompletionUsage & z.infer<typeof UsageExtrasSchema>;

export const extendUsage = (usage: CompletionUsage): ExtendedUsage => {
  const extras = UsageExtrasSchema.safeParse(usage);
  return { ...usage, ...(extras.success ? extras.data : {}) };
};

export const cachedTokensOf = (usage: ExtendedUsage): number =>
  usage.prompt_tokens_details?.cached_tokens ?? usage.prompt_cache_hit_tokens ?? 0;

// a 5 minute cache write of the Messages API costs this much more than input, unless a price says otherwise
const CACHE_WRITE_FACTOR = 1.25;

const charged = (amount: number, currency: Currency): Charge =>
  currency === "RUB" ? { usd: null, rub: amount } : { usd: amount, rub: null };

/** services sending cost_rub repeat roubles in cost, so cost is ignored beside it */
export function reportedCost(usage: object, currency: Currency = "USD"): Charge | null {
  const read = UsageExtrasSchema.safeParse(usage);
  if (!read.success) return null;
  const { cost, cost_usd: usd, cost_rub: rub } = read.data;
  if (rub !== undefined) return { usd: usd ?? null, rub };
  if (usd !== undefined) return { usd, rub: null };
  return cost === undefined ? null : charged(cost, currency);
}

/** What the provider reports, else the prices; null when no source knows, never zero (ADR-0005) */
export function costOf(
  usage: ExtendedUsage,
  prices: Prices,
  currency: Currency = "USD",
): Charge | null {
  const reported = reportedCost(usage, currency);
  if (reported) return reported;
  const long = prices.longPrompt;
  const tier = long && usage.prompt_tokens > long.overTokens ? long : prices;
  if (tier.inputPerM === null || tier.outputPerM === null) return null;
  const cached = cachedTokensOf(usage);
  const written = usage.cache_write_tokens ?? 0;
  const cachedPrice = tier.cachedPerM ?? tier.inputPerM;
  const writePrice = tier.cacheWritePerM ?? tier.inputPerM * CACHE_WRITE_FACTOR;
  return charged(
    ((usage.prompt_tokens - cached - written) * tier.inputPerM +
      cached * cachedPrice +
      written * writePrice +
      usage.completion_tokens * tier.outputPerM) /
      1_000_000,
    prices.currency ?? "USD",
  );
}
