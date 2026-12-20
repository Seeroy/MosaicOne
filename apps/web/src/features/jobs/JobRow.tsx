"use client";

import type { Job } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { STATUS_BADGE } from "./job-status.ts";
import { useJobText } from "./useJobText.ts";
import { JobSwitch } from "./JobSwitch";

export function JobRow({ job }: { job: Job }) {
  const t = useTranslations("jobs");
  const text = useJobText();
  return (
    <tr className="border-border border-t align-top">
      <th scope="row" className="py-3 pr-3 pl-5 text-left font-medium">
        <Link
          href={`/settings/jobs/${job.id}`}
          transitionTypes={["nav-forward"]}
          className="rounded-small outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {job.title}
        </Link>
        {/* on narrow screens the schedule goes under the name */}
        <span className="text-muted-foreground block text-xs font-normal sm:hidden">
          {text.schedule(job)}
        </span>
        {text.pauseNote(job) && (
          <span className="text-muted-foreground block text-xs font-normal">
            {text.pauseNote(job)}
          </span>
        )}
      </th>
      <td className="text-muted-foreground hidden py-3 pr-3 sm:table-cell">{text.schedule(job)}</td>
      <td className="hidden py-3 pr-3 font-mono text-xs tabular-nums md:table-cell">
        {job.nextRunAt ? text.moment(job.nextRunAt, job.timeZone) : "—"}
      </td>
      <td className="py-3 pr-3">
        {job.lastRun ? (
          <Badge variant={STATUS_BADGE[job.lastRun.status]}>
            {t(`status.${job.lastRun.status}`)}
          </Badge>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </td>
      <td className="hidden py-3 pr-3 text-right font-mono text-xs tabular-nums md:table-cell">
        {text.rub(job.monthSpentRub)}
      </td>
      <td className="py-3 pr-5 text-right">
        <JobSwitch job={job} />
      </td>
    </tr>
  );
}
