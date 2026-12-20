"use client";

import { listJobRunsOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { isInFlight, STATUS_BADGE } from "./job-status";
import { JobRunDetail } from "./JobRunDetail";

const REASONS = [
  "missed",
  "overlap",
  "paused",
  "limit_day",
  "limit_period",
  "limit_shared",
  "limit_job_month",
  "ai_unavailable",
  "run_budget",
  "nothing_new",
] as const;
type Reason = (typeof REASONS)[number];
const isReason = (value: string): value is Reason => REASONS.some((reason) => reason === value);

export function JobRunLog({ jobId, openRunId }: { jobId: string; openRunId?: string | null }) {
  const t = useTranslations("jobs");
  const format = useFormatter();
  const [open, setOpen] = useState<string | null>(openRunId ?? null);
  const runs = useQuery({
    ...listJobRunsOptions({ path: { id: jobId }, query: { limit: 30 } }),
    // poll while a run is in progress
    refetchInterval: (query) =>
      query.state.data?.runs.some((run) => isInFlight(run.status)) ? 2000 : false,
  });
  const rows = runs.data?.runs ?? [];

  if (runs.isError) return <ProblemNotice problem={toProblem(runs.error)} />;
  if (!runs.isPending && rows.length === 0)
    return <p className="text-muted-foreground py-2 text-sm">{t("noRuns")}</p>;

  return (
    <ul className="flex flex-col gap-1" aria-label={t("journal")}>
      {rows.map((run) => {
        const expanded = open === run.id;
        const at = new Date(run.startedAt ?? run.createdAt);
        return (
          <li key={run.id}>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setOpen(expanded ? null : run.id)}
              className="hover:bg-surface-warm rounded-control flex min-h-10 w-full flex-wrap items-center gap-x-3 gap-y-1 px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Badge variant={STATUS_BADGE[run.status]}>{t(`status.${run.status}`)}</Badge>
              <time dateTime={at.toISOString()} className="font-mono text-xs tabular-nums">
                {format.dateTime(at, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
              <span className="text-muted-foreground">{t(`trigger.${run.trigger}`)}</span>
              {run.reason && isReason(run.reason) && (
                <span className="text-muted-foreground">{t(`reason.${run.reason}`)}</span>
              )}
              <span className="text-muted-foreground ml-auto font-mono text-xs tabular-nums">
                {run.costRub === null
                  ? t("run.costUnknown")
                  : format.number(run.costRub, {
                      style: "currency",
                      currency: "RUB",
                      maximumFractionDigits: 2,
                    })}
              </span>
            </button>
            {expanded && <JobRunDetail jobId={jobId} run={run} />}
          </li>
        );
      })}
    </ul>
  );
}
