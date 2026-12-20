"use client";

import type { ManagedAccount } from "@mosaic/api-client";
import { useFormatter, useTranslations } from "next-intl";

/** Money of the last 30 days first; calls with no known price are named, never counted as free */
export function AccountSpending({ spend }: { spend: ManagedAccount["spend"] }) {
  const t = useTranslations("users.accounts.spend");
  const format = useFormatter();
  const rub = (value: number): string =>
    format.number(value, { style: "currency", currency: "RUB", maximumFractionDigits: 2 });
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-meta text-xs">{t("recent")}</p>
      <p className="font-mono text-[26px] leading-tight font-semibold tabular-nums">
        {rub(spend.recentRub)}
      </p>
      <p className="text-muted-foreground text-xs">
        {t("total", { amount: rub(spend.totalRub) })}
        {spend.unpricedCalls > 0 && ` · ${t("unpriced", { count: spend.unpricedCalls })}`}
      </p>
    </div>
  );
}
