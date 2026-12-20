"use client";

import {
  createJobMutation,
  listJobsOptions,
  listJobsQueryKey,
  listJobTemplatesOptions,
  updateJobMutation,
} from "@mosaic/api-client";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";

/** The weekly review is an agent job, unchecking pauses it */
export function WeeklyReviewChoice() {
  const t = useTranslations("onboarding.jobs");
  const queryClient = useQueryClient();
  const templates = useQuery(listJobTemplatesOptions());
  const jobs = useQuery(listJobsOptions());
  const refresh = () => queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
  const create = useMutation({ ...createJobMutation(), onSuccess: refresh, meta: OWN_FEEDBACK });
  const update = useMutation({ ...updateJobMutation(), onSuccess: refresh, meta: OWN_FEEDBACK });
  const template = templates.data?.templates.find((item) => item.key === "weekly-review");
  const job = jobs.data?.jobs.find((item) => item.title === template?.title);
  const error = templates.error ?? jobs.error ?? create.error ?? update.error;
  const toggle = (on: boolean): void => {
    if (job) update.mutate({ path: { id: job.id }, body: { paused: !on } });
    else if (on && template) {
      const { key: _key, ...fields } = template;
      create.mutate({ body: fields });
    }
  };

  return (
    <>
      {template && jobs.data && (
        <label className="bg-surface-solid flex items-center gap-3 rounded-control px-4 py-3 text-sm shadow-sm ring-1 ring-border">
          <Checkbox
            checked={job?.status === "active"}
            disabled={create.isPending || update.isPending}
            onCheckedChange={(checked) => toggle(checked === true)}
          />
          <span className="flex flex-1 flex-col">
            {template.title}
            <span className="text-muted-foreground text-xs">{t("weeklyHint")}</span>
          </span>
          <span className="text-meta font-mono text-xs">{job?.time ?? template.time}</span>
        </label>
      )}
      <FailureNotice error={error} />
    </>
  );
}
