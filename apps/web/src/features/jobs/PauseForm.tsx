"use client";

import { getJobQueryKey, type Job, listJobsQueryKey, updateJobMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { DialogFooter } from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Check } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";

/** `YYYY-MM-DD` in the job's zone, the earliest end of a pause */
const tomorrowIn = (timeZone: string): string =>
  new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(Date.now() + 86_400_000));

export function PauseForm({ job, onClose }: { job: Job; onClose: () => void }) {
  const t = useTranslations("jobs.pauseUntil");
  const queryClient = useQueryClient();
  const [day, setDay] = useState(job.pausedUntil ?? tomorrowIn(job.timeZone));
  const update = useMutation({
    ...updateJobMutation(),
    meta: INLINE_ERROR,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getJobQueryKey({ path: { id: job.id } }) });
      onClose();
    },
  });
  const refused = useFieldErrors(update.error, { pausedUntil: {} });
  const field = refused.field("pausedUntil", "job-paused-until");

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate({ path: { id: job.id }, body: { pausedUntil: day } });
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="job-paused-until">{t("day")}</Label>
        <Input
          type="date"
          required
          min={tomorrowIn(job.timeZone)}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          {...field.control}
        />
        {field.error}
      </div>
      {refused.rest && <ProblemNotice problem={refused.rest} />}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={update.isPending}>
          <Check weight="bold" aria-hidden="true" />
          {t("confirm")}
        </Button>
      </DialogFooter>
    </form>
  );
}
