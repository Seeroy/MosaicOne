"use client";

import { getUsageTargetsOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { Progress } from "@mosaic/ui/components/ui/progress";

const SHOWN = 5;

export function ByModulesWidget() {
  const t = useTranslations("home.byModules");
  const format = useFormatter();
  const targets = useQuery(getUsageTargetsOptions({ query: { days: 30 } }));
  if (targets.error) return <ProblemNotice problem={toProblem(targets.error)} />;
  if (!targets.data) return null;
  const rows = targets.data.modules.filter((row) => row.calls > 0);
  if (rows.length === 0) return <p className="text-muted-foreground text-sm">{t("empty")}</p>;
  const most = Math.max(...rows.map((row) => row.rub));
  const hidden = rows.length - SHOWN;
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {rows.slice(0, SHOWN).map((row) => (
          <li key={row.key} className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2.5 text-sm">
              <span className="min-w-0 flex-1 truncate">{row.title}</span>
              {row.exhausted && (
                <span className="text-danger text-xs font-medium">{t("spent")}</span>
              )}
              <span className="font-mono tabular-nums">
                {format.number(row.rub, {
                  style: "currency",
                  currency: "RUB",
                  maximumFractionDigits: row.rub < 100 ? 2 : 0,
                })}
              </span>
            </div>
            <Progress
              value={most > 0 ? Math.max((row.rub / most) * 100, 2) : 0}
              indicatorClassName={row.exhausted ? "bg-danger" : "bg-chart"}
            />
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <p className="text-muted-foreground text-xs">{t("more", { count: hidden })}</p>
      )}
    </div>
  );
}
