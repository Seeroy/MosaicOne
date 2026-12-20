export type Currency = "RUB" | "USD" | `own:${string}`;

export interface Amount {
  rub: number;
  usd: number;
  billed: number;
}

export const unitOf = (currency: Currency): string | undefined =>
  currency.startsWith("own:") ? currency.slice(4) : undefined;

export const amountIn = (amount: Amount, currency: Currency): number => {
  if (currency === "RUB") return amount.rub;
  return currency === "USD" ? amount.usd : amount.billed;
};

const SIGNS: Readonly<Record<string, string>> = { RUB: "₽", USD: "$", credits: "cr." };

export const unitSign = (unit: string): string => SIGNS[unit] ?? unit;
