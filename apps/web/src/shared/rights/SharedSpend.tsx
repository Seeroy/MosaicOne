"use client";

import { Progress } from "@mosaic/ui/components/ui/progress";
import { useFormatter, useTranslations } from "next-intl";

/** what the keys of the administrator cost this month, against the cap */
export function SharedSpend({ spentRub, capRub }: { spentRub: number; capRub: number }) {
  const t = useTranslations("rights.spend");
  const format = useFormatter();
  const money = (value: number): string =>
    format.number(value, { style: "currency", currency: "RUB", maximumFractionDigits: 2 });
  const spent = spentRub >= capRub;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-mono text-lg font-semibold tabular-nums">{money(spentRub)}</span>
        <span className="text-meta text-xs">{t("of", { cap: money(capRub) })}</span>
      </div>
      <Progress
        meter
        value={spentRub}
        max={capRub}
        label={t("label")}
        {...(spent && { indicatorClassName: "bg-destructive" })}
      />
      <p className={spent ? "text-destructive text-xs" : "text-meta text-xs"}>
        {t(spent ? "spent" : "note")}
      </p>
    </div>
  );
}
