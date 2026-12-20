"use client";

import { listAiBalancesOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { PageSection } from "@mosaic/ui/components/page-section";
import { Wallet } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";

/** Only providers that report a balance */
export function ProviderBalances() {
  const t = useTranslations("usage.balances");
  const query = useQuery({ ...listAiBalancesOptions(), staleTime: 5 * 60 * 1000 });
  const rows = query.data?.balances ?? [];
  if (query.isError) return <ProblemNotice problem={toProblem(query.error)} />;
  if (rows.length === 0) return null;

  return (
    <PageSection title={t("title")}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {rows.map((row) => (
          <li
            key={row.providerId}
            className="bg-surface-solid rounded-card flex flex-col gap-2 p-4 shadow-sm ring-1 ring-border"
          >
            <span className="flex items-center gap-2 text-sm font-medium">
              <Wallet weight="duotone" className="text-accent-text size-5" />
              <span className="min-w-0 flex-1 truncate">{row.name}</span>
              {row.available === false && <Badge variant="destructive">{t("empty")}</Badge>}
            </span>
            {row.errorCode ? (
              <ProblemNotice problem={{ code: row.errorCode }} />
            ) : (
              <ul className="font-mono text-sm tabular-nums">
                {row.lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </PageSection>
  );
}
