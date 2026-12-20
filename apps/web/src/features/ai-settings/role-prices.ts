import type { AiRole } from "@mosaic/api-client";

export const PRICE_FIELDS = ["inputPerM", "cachedPerM", "outputPerM", "perMinute"] as const;
type PriceField = (typeof PRICE_FIELDS)[number];

/** The owner's own prices of a role, null means not set */
export type OwnPrices = AiRole["prices"];

/** What the provider's list or the hub itself says the model costs */
export type ListedPrices = NonNullable<AiRole["listedPrices"]>;

export type PriceCurrency = OwnPrices["currency"];

export type PriceForm = Record<PriceField, string> & { currency: PriceCurrency };

const text = (value: number | null | undefined): string => value?.toString() ?? "";

export const toPriceForm = (prices: OwnPrices | undefined): PriceForm => ({
  inputPerM: text(prices?.inputPerM),
  cachedPerM: text(prices?.cachedPerM),
  outputPerM: text(prices?.outputPerM),
  perMinute: text(prices?.perMinute),
  currency: prices?.currency ?? "USD",
});

/** Empty or unreadable clears the price, a comma works as a decimal point */
const amount = (typed: string): number | null => {
  const value = Number(typed.trim().replace(",", "."));
  return typed.trim() === "" || !Number.isFinite(value) || value < 0 ? null : value;
};

export const toPriceBody = (form: PriceForm): OwnPrices => ({
  inputPerM: amount(form.inputPerM),
  cachedPerM: amount(form.cachedPerM),
  outputPerM: amount(form.outputPerM),
  perMinute: amount(form.perMinute),
  currency: form.currency,
});
