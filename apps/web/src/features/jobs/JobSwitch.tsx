"use client";

import { getJobQueryKey, type Job, listJobsQueryKey, updateJobMutation } from "@mosaic/api-client";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";

/** Errors go to a toast, the switch has no room for text */
export function JobSwitch({ job }: { job: Job }) {
  const t = useTranslations("jobs");
  const queryClient = useQueryClient();
  const toggle = useMutation({
    ...updateJobMutation(),
    meta: QUIET_SUCCESS,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getJobQueryKey({ path: { id: job.id } }) });
    },
  });
  const on = job.status === "active";
  return (
    <Switch
      aria-label={t("toggle", { title: job.title })}
      checked={toggle.isPending ? !on : on}
      disabled={toggle.isPending}
      onCheckedChange={(next) => toggle.mutate({ path: { id: job.id }, body: { paused: !next } })}
    />
  );
}
