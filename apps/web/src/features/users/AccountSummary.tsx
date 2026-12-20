"use client";

import { listAccountsOptions } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

const ACTIVE_DAYS = 30;

/** The exact numbers for the administrator; the anonymous statistics only ever get a basket of the total */
export function AccountSummary() {
  const t = useTranslations("users.summary");
  const accounts = useQuery(listAccountsOptions());
  const items = accounts.data?.items;
  if (!items) return null;
  const since = Date.now() - ACTIVE_DAYS * 24 * 60 * 60 * 1000;
  const figures = [
    ["total", items.length],
    [
      "active",
      items.filter((item) => item.activeAt && new Date(item.activeAt).getTime() >= since).length,
    ],
    ["blocked", items.filter((item) => item.blockedAt !== null).length],
    ["invited", items.filter((item) => item.invitedAs !== null).length],
  ] as const;
  return (
    <section aria-labelledby="summary-title" className="flex flex-col gap-3">
      <h2 id="summary-title" className="sr-only">
        {t("title")}
      </h2>
      <Card className="gap-0 p-0">
        <dl className="grid grid-cols-2 sm:grid-cols-4">
          {figures.map(([key, value]) => (
            <div
              key={key}
              className="border-border flex flex-col gap-0.5 border-r px-4 py-3 last:border-r-0"
            >
              <dt className="text-meta text-xs">{t(key, { days: ACTIVE_DAYS })}</dt>
              <dd className="font-mono text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="text-meta text-xs">{t("basket")}</p>
    </section>
  );
}
