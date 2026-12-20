"use client";

import { addJobFeedbackMutation, listJobsQueryKey } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { ThumbsDown, ThumbsUp } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";

/** The next job run reads this feedback */
export function JobFeedback({ job }: { job: { jobId: string; jobRunId: string } }) {
  const t = useTranslations("chat.job");
  const queryClient = useQueryClient();
  const [said, setSaid] = useState<"less" | "more" | null>(null);
  const feedback = useMutation({
    ...addJobFeedbackMutation(),
    meta: { success: t("saved"), error: false },
  });

  const say = (kind: "less" | "more"): void => {
    feedback.mutate(
      { path: { id: job.jobId }, body: { kind, jobRunId: job.jobRunId } },
      {
        onSuccess: () => {
          setSaid(kind);
          void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={said === "less"}
          disabled={said !== null || feedback.isPending}
          onClick={() => say("less")}
        >
          <ThumbsDown weight={said === "less" ? "fill" : "duotone"} />
          {t("less")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={said === "more"}
          disabled={said !== null || feedback.isPending}
          onClick={() => say("more")}
        >
          <ThumbsUp weight={said === "more" ? "fill" : "duotone"} />
          {t("more")}
        </Button>
      </div>
      <FailureNotice error={feedback.error} />
    </div>
  );
}
