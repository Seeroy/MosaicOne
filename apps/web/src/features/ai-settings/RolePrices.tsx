"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { CurrencyDollar, CurrencyRub } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import {
  type ListedPrices,
  PRICE_FIELDS,
  type PriceCurrency,
  type PriceForm,
} from "./role-prices.ts";

const SIGN = { USD: "$", RUB: "₽" } as const satisfies Record<PriceCurrency, string>;

export function RolePrices({
  idPrefix,
  listed,
  value,
  onChange,
  onCurrency,
  onLeave,
  byMinute,
}: {
  idPrefix: string;
  /** undefined: the model is not saved yet, so nothing is known about its list price */
  listed: ListedPrices | null | undefined;
  value: PriceForm;
  /** every letter typed */
  onChange: (value: PriceForm) => void;
  onCurrency: (value: PriceForm) => void;
  /** a price field is left */
  onLeave: () => void;
  /** recognition can be priced by the length of a recording */
  byMinute: boolean;
}) {
  const t = useTranslations("aiSettings.roles.prices");
  const format = useFormatter();
  const money = (amount: number | null, currency: PriceCurrency): string =>
    amount === null
      ? t("unknown")
      : `${format.number(amount, { maximumFractionDigits: 4 })} ${SIGN[currency]}`;
  const fields = PRICE_FIELDS.filter((field) => byMinute || field !== "perMinute");

  const listedLine = (prices: ListedPrices): string =>
    prices.perMinute !== null && prices.inputPerM === null
      ? t("listedMinute", { price: money(prices.perMinute, prices.currency) })
      : t("listed", {
          input: money(prices.inputPerM, prices.currency),
          output: money(prices.outputPerM, prices.currency),
        });

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">{t("title")}</legend>
      <p className="text-muted-foreground text-xs">{t("hint")}</p>
      {listed !== undefined && (
        <p className="text-muted-foreground text-xs">
          {listed === null ? t("notListed") : listedLine(listed)}
          {listed?.asOf != null && (
            <span className="block">
              {t("asOf", {
                date: format.dateTime(new Date(listed.asOf), {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                }),
              })}
            </span>
          )}
        </p>
      )}
      <Segmented<PriceCurrency>
        label={t("currency")}
        value={value.currency}
        onChange={(currency) => onCurrency({ ...value, currency })}
        options={[
          { value: "USD", icon: CurrencyDollar, label: t("usd") },
          { value: "RUB", icon: CurrencyRub, label: t("rub") },
        ]}
      />
      <div className="grid gap-2 sm:grid-cols-3">
        {fields.map((field) => (
          <div key={field} className="flex flex-col gap-1">
            <Label htmlFor={`${idPrefix}-${field}`} className="text-xs font-normal">
              {t(field)}
            </Label>
            <Input
              id={`${idPrefix}-${field}`}
              inputMode="decimal"
              autoComplete="off"
              value={value[field]}
              onChange={(event) => onChange({ ...value, [field]: event.target.value })}
              onBlur={onLeave}
              className="font-mono"
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
