"use client";

import { getUsageBreakdownOptions } from "@mosaic/api-client";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { Cpu, Plugs, TreeStructure, UserGear } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import type { Amount } from "./currency.ts";
import { Progress } from "@mosaic/ui/components/ui/progress";

export const DIMENSIONS = ["source", "model", "role", "provider"] as const;
type Dimension = (typeof DIMENSIONS)[number];

const ICONS = { source: TreeStructure, model: Cpu, role: UserGear, provider: Plugs } as const;
const SOURCE_KEYS = ["run", "module", "job", "automation", "search", "background"] as const;
const TONES = [
  "[--tone:var(--tile-notes)]",
  "[--tone:var(--tile-tasks)]",
  "[--tone:var(--accent-text)]",
  "[--tone:var(--tile-calendar)]",
  "[--tone:var(--tile-reminders)]",
] as const;

export function Breakdown({
  by,
  range,
  money,
}: {
  by: Dimension;
  range: { days: number; unit?: string };
  money: (amount: Amount) => string;
}) {
  const t = useTranslations("usage");
  const query = useQuery(getUsageBreakdownOptions({ query: { by, ...range } }));
  const own = range.unit !== undefined;
  // in a provider unit only its own rows count
  const rows = (query.data?.rows ?? []).filter((row) => !own || row.billed > 0);
  const weigh = (row: (typeof rows)[number]): number => (own ? row.billed : row.rub);
  const total = rows.reduce((sum, row) => sum + weigh(row), 0);
  const Mark = ICONS[by];
  const label = (key: string): string => {
    const known = SOURCE_KEYS.find((item) => item === key);
    return by === "source" && known ? t(`sources.${known}`) : key;
  };
  return (
    <Card className="min-w-0 gap-3 p-4">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Mark weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
        {t(`by.${by}`)}
      </h2>
      <FailureNotice error={query.error} />
      {query.isSuccess && rows.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      )}
      <ul className="flex flex-col gap-3">
        {rows
          .toSorted((a, b) => weigh(b) - weigh(a))
          .map((row, index) => {
            const share = total > 0 ? Math.round((weigh(row) / total) * 100) : 0;
            return (
              <li key={row.key} className={cn("flex flex-col gap-1", TONES[index % TONES.length])}>
                <span className="flex items-center gap-2 text-sm">
                  <span className="size-2 shrink-0 rounded-full bg-(--tone)" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate" title={label(row.key)}>
                    {label(row.key)}
                  </span>
                  <span className="text-meta font-mono text-xs">{share}%</span>
                  <span className="font-mono text-xs tabular-nums">
                    {money(row)}
                    {!own && row.unknown > 0 && " *"}
                  </span>
                </span>
                <Progress value={share} className="h-1" indicatorColor="var(--tone)" />
                <span className="text-meta font-mono text-[11px]">
                  {t("rowNote", { calls: row.calls, tokens: row.tokens })}
                </span>
              </li>
            );
          })}
      </ul>
    </Card>
  );
}
