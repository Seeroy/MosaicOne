"use client";

import { listAutomationRunsInfiniteOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { feedRow } from "@mosaic/ui/lib/feed-row";
import { ClockClockwise, CaretDown } from "@phosphor-icons/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";

const REASONS = [
  "missed",
  "limit_day",
  "limit_period",
  "limit_shared",
  "limit_module",
  "limit_automation",
  "ai_unavailable",
  "empty",
] as const;

export function AutomationRuns() {
  const t = useTranslations("logs.automations");
  const format = useFormatter();
  const query = useInfiniteQuery({
    ...listAutomationRunsInfiniteOptions(),
    initialPageParam: {},
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.runs) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <FailureNotice error={query.error} />
      {!query.isPending && rows.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-sm">
          <ClockClockwise weight="duotone" className="size-8" aria-hidden="true" />
          <p>{t("empty")}</p>
        </div>
      )}
      {rows.length > 0 && (
        <ul className="bg-surface-solid rounded-card divide-border flex flex-col divide-y px-4 shadow-sm ring-1 ring-border">
          {rows.map((run) => {
            const reason = REASONS.find((item) => item === run.reason);
            return (
              <li key={run.id} ref={feedRow} className="feed-row flex flex-col gap-1 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={
                      run.status === "failed"
                        ? "destructive"
                        : run.status === "completed"
                          ? "secondary"
                          : "outline"
                    }
                  >
                    {t(`status.${run.status}`)}
                  </Badge>
                  <span className="text-sm font-medium">{run.title}</span>
                  <span className="text-meta font-mono text-xs">
                    {format.dateTime(new Date(run.createdAt), {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className="text-meta font-mono text-xs">
                    {run.source} · {t(`trigger.${run.trigger}`)}
                  </span>
                </div>
                {reason && <p className="text-muted-foreground text-sm">{t(`reason.${reason}`)}</p>}
                {run.error && <p className="text-danger text-sm break-words">{run.error}</p>}
              </li>
            );
          })}
        </ul>
      )}
      {query.hasNextPage && (
        <Button
          variant="outline"
          className="self-center"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          <CaretDown weight="bold" aria-hidden="true" />
          {t("more")}
        </Button>
      )}
    </div>
  );
}
