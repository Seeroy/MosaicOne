"use client";

import { getModuleCallsOptions } from "@mosaic/api-client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { Amount } from "./currency.ts";

export function ModuleCalls({
  slug,
  range,
  money,
}: {
  slug: string;
  range: { days: number; unit?: string };
  money: (amount: Amount) => string;
}) {
  const t = useTranslations("usage.targets");
  const format = useFormatter();
  const query = useQuery({
    ...getModuleCallsOptions({ path: { slug }, query: range }),
    placeholderData: keepPreviousData,
  });
  if (query.isError) return <ProblemNotice problem={toProblem(query.error)} />;
  if (!query.data) {
    return (
      <p role="status" className="text-muted-foreground text-sm">
        {t("loading")}
      </p>
    );
  }
  const { calls, older } = query.data;
  if (calls.length === 0) {
    return <p className="text-muted-foreground text-sm">{t("noCalls")}</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-border flex flex-col divide-y">
        {calls.map((item) => (
          <li key={item.id} className="flex items-baseline gap-3 py-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-mono text-[13px]">{item.model}</span>
              <span className="text-muted-foreground text-xs">
                {format.dateTime(new Date(item.createdAt), {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                {` · ${t(`role.${item.role}`)}`}
                {item.automation !== null && ` · ${item.automation}`}
                {` · ${t("tokens", { count: item.tokens })}`}
              </span>
            </span>
            <span className="font-mono text-xs tabular-nums">
              {range.unit === undefined && item.unknown ? t("unknownPrice") : money(item)}
            </span>
          </li>
        ))}
      </ul>
      {older && (
        <p className="text-muted-foreground text-xs">{t("latestOnly", { count: calls.length })}</p>
      )}
    </div>
  );
}
