"use client";

import { getUsageTopOptions } from "@mosaic/api-client";
import { ArrowRight, ChatCircle, ListChecks } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { Amount } from "./currency.ts";

type Kind = "chats" | "jobs";

export function TopSpenders({
  range,
  money,
}: {
  range: { days: number; unit?: string };
  money: (amount: Amount) => string;
}) {
  const t = useTranslations("usage.top");
  const query = useQuery(getUsageTopOptions({ query: range }));
  if (query.isError) return <ProblemNotice problem={toProblem(query.error)} />;

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {(["chats", "jobs"] satisfies Kind[]).map((kind) => {
        const rows = (query.data?.[kind] ?? []).filter(
          (row) => range.unit === undefined || row.billed > 0,
        );
        const Icon = kind === "chats" ? ChatCircle : ListChecks;
        return (
          <section
            key={kind}
            aria-labelledby={`top-${kind}`}
            className="bg-surface-solid rounded-card flex flex-col gap-1 p-4 shadow-sm ring-1 ring-border"
          >
            <h2 id={`top-${kind}`} className="flex items-center gap-2 font-semibold">
              <Icon weight="duotone" className="text-accent-text size-5" />
              {t(kind)}
            </h2>
            {rows.length === 0 && !query.isPending && (
              <p className="text-muted-foreground py-3 text-sm">{t("empty")}</p>
            )}
            <ul className="divide-border flex flex-col divide-y">
              {rows.map((row) => (
                <li key={row.id}>
                  <Link
                    href={kind === "chats" ? `/c/${row.id}` : "/settings/jobs"}
                    className="group flex items-center gap-3 rounded-small py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="min-w-0 flex-1 truncate">{row.title ?? t("untitled")}</span>
                    <span className="font-mono text-xs tabular-nums">
                      {money(row)}
                      {range.unit === undefined && row.unknown > 0 && " *"}
                    </span>
                    <ArrowRight className="text-meta size-3.5 group-hover:text-foreground" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
