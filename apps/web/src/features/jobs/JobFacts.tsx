"use client";

import type { Job } from "@mosaic/api-client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useJobText } from "./useJobText";
import { JobFact } from "./JobFact";

export function JobFacts({ job }: { job: Job }) {
  const t = useTranslations("jobs");
  const text = useJobText();
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
      <JobFact name={t("table.schedule")}>
        {text.schedule(job)} <span className="text-meta font-mono text-xs">{job.timeZone}</span>
      </JobFact>
      <JobFact name={t("next")}>
        {job.nextRunAt ? text.moment(job.nextRunAt, job.timeZone) : "—"}
      </JobFact>
      <JobFact name={t("form.sources")}>
        {job.sources.length === 0 ? (
          t("anySources")
        ) : (
          <ul>
            {job.sources.map((source) => (
              <li key={source} className="font-mono text-xs break-all">
                {source}
              </li>
            ))}
          </ul>
        )}
      </JobFact>
      <JobFact name={t("form.delivery")}>
        {t(`delivery.${job.delivery}`)}
        {job.delivery === "chat" && job.chatId && (
          <>
            {" · "}
            <Link href={`/c/${job.chatId}`} className="text-accent-text underline">
              {t("openChat")}
            </Link>
          </>
        )}
      </JobFact>
      <JobFact name={t("form.format")}>{t(`format.${job.format}`)}</JobFact>
      <JobFact name={t("form.model")}>
        {job.modelRole === "fast" ? t("form.modelFast") : t("form.modelChat")}
      </JobFact>
      <JobFact name={t("table.month")}>
        <span className="font-mono text-xs tabular-nums">
          {job.monthBudgetRub === null
            ? t("budgetMonthNoLimit", { spent: text.rub(job.monthSpentRub) })
            : t("budgetMonth", {
                spent: text.rub(job.monthSpentRub),
                limit: text.rub(job.monthBudgetRub),
              })}
          {" · "}
          {t("budgetRun", {
            limit: job.runBudgetRub === null ? t("noLimit") : text.rub(job.runBudgetRub),
          })}
        </span>
      </JobFact>
    </dl>
  );
}
