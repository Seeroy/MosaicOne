"use client";

import { CaretDown } from "@phosphor-icons/react";
import { listRunsInfiniteOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { feedRow } from "@mosaic/ui/lib/feed-row";
import { useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useStamp } from "./useStamp.ts";

const STATUSES = [
  "queued",
  "running",
  "awaiting_confirmation",
  "completed",
  "failed",
  "stopped",
  "interrupted",
] as const;

export function AgentRuns({ runId, onShowAll }: { runId: string | null; onShowAll: () => void }) {
  const t = useTranslations("logs");
  const stamp = useStamp();
  const format = useFormatter();
  const query = useInfiniteQuery({
    ...listRunsInfiniteOptions(runId ? { query: { runId } } : {}),
    initialPageParam: {},
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const rows = query.data?.pages.flatMap((page) => page.runs) ?? [];
  const statusLabel = (status: string): string => {
    const known = STATUSES.find((item) => item === status);
    return known ? t(`status.${known}`) : status;
  };
  const seconds = (start: Date | null | undefined, end: Date | null | undefined): string | null =>
    start && end
      ? format.number((new Date(end).getTime() - new Date(start).getTime()) / 1000, {
          style: "unit",
          unit: "second",
          unitDisplay: "narrow",
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : null;

  return (
    <div className="flex flex-col gap-4">
      {runId && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-meta font-mono text-xs break-all">
            {t("oneRun", { id: runId })}
          </span>
          <Button variant="secondary" size="sm" onClick={onShowAll}>
            <CaretDown weight="bold" aria-hidden="true" />
            {t("allRuns")}
          </Button>
        </div>
      )}
      <FailureNotice error={query.error} />
      {!query.isPending && rows.length === 0 && (
        <p className="text-muted-foreground py-12 text-center text-sm">{t("runsEmpty")}</p>
      )}
      <ul className="flex flex-col">
        {rows.map((run) => (
          <li
            key={run.id}
            ref={feedRow}
            className="feed-row border-border grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-b py-3 last:border-b-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  run.status === "failed" || run.status === "interrupted"
                    ? "destructive"
                    : run.status === "completed"
                      ? "secondary"
                      : "outline"
                }
              >
                {statusLabel(run.status)}
              </Badge>
              <span className="text-meta font-mono text-xs">{stamp(run.createdAt)}</span>
              <span className="text-meta font-mono text-xs">
                {t("steps", { steps: run.steps, tools: run.toolCalls })}
              </span>
            </div>
            <span className="flex items-center gap-3">
              <span className="text-meta font-mono text-xs">
                {seconds(run.startedAt, run.finishedAt)}
              </span>
              <Link
                href={`/c/${run.conversationId}`}
                className="text-accent-text text-xs underline"
              >
                {t("openConversation")}
              </Link>
            </span>
            {(run.errorCode || run.errorDetail) && (
              <p className="text-danger col-span-2 text-sm break-words">
                {run.errorCode}
                {run.errorDetail ? `: ${run.errorDetail}` : ""}
              </p>
            )}
          </li>
        ))}
      </ul>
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
