"use client";

import { useFormatter } from "next-intl";

/** Roubles in the language of the page, kopecks only for small sums */
export function useRub(): (value: number) => string {
  const format = useFormatter();
  return (value: number): string =>
    format.number(value, {
      style: "currency",
      currency: "RUB",
      maximumFractionDigits: value < 100 ? 2 : 0,
    });
}
