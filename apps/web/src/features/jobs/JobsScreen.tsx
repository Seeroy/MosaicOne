"use client";

import { listJobsOptions } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { ListChecks, Plus } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { type JobDraft, JobFormDialog } from "./JobFormDialog";
import { isInFlight } from "./job-status";
import { JobTemplates } from "./JobTemplates";
import { JobRow } from "./JobRow";

export function JobsScreen() {
  const t = useTranslations("jobs");
  const router = useRouter();
  const query = useQuery({
    ...listJobsOptions(),
    refetchInterval: (state) =>
      state.state.data?.jobs.some((job) => isInFlight(job.lastRun?.status)) ? 3000 : false,
  });
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const jobs = query.data?.jobs ?? [];

  return (
    <SettingsPage
      subtitle={t("subtitle")}
      actions={
        <>
          <Button
            variant="primary"
            data-tour="jobs-create"
            onClick={() => setDraft({ kind: "new" })}
          >
            <Plus weight="bold" />
            {t("create")}
          </Button>
        </>
      }
    >
      <FailureNotice error={query.error} />

      {!query.isPending && jobs.length === 0 && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-14 text-center text-sm">
          <ListChecks weight="duotone" className="size-8" aria-hidden="true" />
          <p className="text-foreground font-medium">{t("empty")}</p>
          <p className="max-w-md">{t("emptyHint")}</p>
        </div>
      )}

      {jobs.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{t("title")}</caption>
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th scope="col" className="py-3 pr-3 pl-5 font-medium">
                  {t("table.name")}
                </th>
                <th scope="col" className="hidden py-3 pr-3 font-medium sm:table-cell">
                  {t("table.schedule")}
                </th>
                <th scope="col" className="hidden py-3 pr-3 font-medium md:table-cell">
                  {t("next")}
                </th>
                <th scope="col" className="py-3 pr-3 font-medium">
                  {t("lastRun")}
                </th>
                <th scope="col" className="hidden py-3 pr-3 text-right font-medium md:table-cell">
                  {t("table.month")}
                </th>
                <th scope="col" className="py-3 pr-5 text-right font-medium">
                  {t("table.on")}
                </th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <JobRow key={job.id} job={job} />
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {query.data && (
        <JobTemplates jobs={jobs} onUse={(template) => setDraft({ kind: "template", template })} />
      )}
      <JobFormDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={(job) => router.push(`/settings/jobs/${job.id}`)}
      />
    </SettingsPage>
  );
}
