"use client";

import {
  listAutomationsOptions,
  listAutomationsQueryKey,
  updateAutomationMutation,
} from "@mosaic/api-client";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { WeeklyReviewChoice } from "./WeeklyReviewChoice";

export function JobsStep() {
  const t = useTranslations("onboarding.jobs");
  const queryClient = useQueryClient();
  const automations = useQuery(listAutomationsOptions());
  const update = useMutation({
    ...updateAutomationMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listAutomationsQueryKey() }),
  });
  const brief = automations.data?.automations.find(
    (item) => item.source === "core" && item.key === "brief.morning",
  );
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-sm">{t("text")}</p>
      {brief ? (
        <label className="bg-surface-solid flex items-center gap-3 rounded-control px-4 py-3 text-sm shadow-sm ring-1 ring-border">
          <Checkbox
            checked={!brief.paused}
            onCheckedChange={(checked) =>
              update.mutate({ path: { id: brief.id }, body: { paused: checked !== true } })
            }
          />
          <span className="flex-1">{t("brief")}</span>
          {brief.time && <span className="text-meta font-mono text-xs">{brief.time}</span>}
        </label>
      ) : (
        <p className="text-muted-foreground text-sm">{t("appears")}</p>
      )}
      <WeeklyReviewChoice />
      <FailureNotice error={update.error} />
    </div>
  );
}
