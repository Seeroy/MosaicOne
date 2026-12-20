"use client";

import {
  createJobMutation,
  type Job,
  listJobsQueryKey,
  updateJobMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { Check } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { draftOf, isComplete, jobBody, type JobDraft, type JobPrefill } from "./job-draft.ts";
import { JobBudgetFields } from "./JobBudgetFields";
import { JobOutputFields } from "./JobOutputFields";
import { JobScheduleFields } from "./JobScheduleFields";

/** An empty budget means no limit */
export function JobForm({
  job,
  from,
  onDone,
  onCancel,
}: {
  job: Job | null;
  from?: JobPrefill | undefined;
  onDone: (saved: Job) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("jobs");
  const queryClient = useQueryClient();
  const source = job ?? from ?? null;
  const [initial] = useState(() => draftOf(source));
  const [draft, setDraft] = useState(initial);
  const change = (patch: Partial<JobDraft>): void =>
    setDraft((current) => ({ ...current, ...patch }));

  const done = (saved: Job): void => {
    void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
    onDone(saved);
  };
  const create = useMutation({ ...createJobMutation(), onSuccess: done, meta: INLINE_ERROR });
  const update = useMutation({ ...updateJobMutation(), onSuccess: done, meta: INLINE_ERROR });
  const pending = create.isPending || update.isPending;
  const refused = useFieldErrors(create.error ?? update.error, {
    title: {},
    instruction: {},
    rrule: {},
    time: {},
    sources: {},
    runBudgetRub: {},
    monthBudgetRub: {},
  });
  const titleField = refused.field("title", "job-title");
  const instructionField = refused.field("instruction", "job-instruction", "job-instruction-hint");
  const ruleField = refused.field("rrule", "job-rule");
  const timeField = refused.field("time", "job-time");
  const sourcesField = refused.field("sources", "job-sources", "job-sources-hint");
  const runBudgetField = refused.field("runBudgetRub", "job-run-budget");
  const monthBudgetField = refused.field("monthBudgetRub", "job-month-budget");

  const valid = isComplete(draft);

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const fields = jobBody(draft, source);
        if (job) {
          update.mutate({
            path: { id: job.id },
            body: { ...fields, adjustments: draft.adjustments },
          });
        } else {
          create.mutate({ body: { ...fields, ...(from && { timeZone: from.timeZone }) } });
        }
      }}
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="job-title">{t("form.name")}</Label>
        <Input
          id="job-title"
          value={draft.title}
          maxLength={120}
          placeholder={t("form.namePlaceholder")}
          onChange={(event) => change({ title: event.target.value })}
          {...titleField.control}
        />
        {titleField.error}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="job-instruction">{t("form.instruction")}</Label>
        <Textarea
          id="job-instruction"
          value={draft.instruction}
          maxLength={4000}
          rows={4}
          placeholder={t("form.instructionPlaceholder")}
          onChange={(event) => change({ instruction: event.target.value })}
          {...instructionField.control}
        />
        {instructionField.error}
        <p id="job-instruction-hint" className="text-muted-foreground text-sm">
          {t("form.instructionHint")}
        </p>
      </div>

      <JobScheduleFields
        draft={draft}
        customRule={initial.frequency === "custom" ? (source?.rrule ?? "") : null}
        rule={ruleField}
        time={timeField}
        onChange={change}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="job-sources">{t("form.sources")}</Label>
        <Textarea
          id="job-sources"
          value={draft.sources}
          rows={3}
          placeholder={t("form.sourcesPlaceholder")}
          onChange={(event) => change({ sources: event.target.value })}
          {...sourcesField.control}
        />
        {sourcesField.error}
        <p id="job-sources-hint" className="text-muted-foreground text-sm">
          {t("form.sourcesHint")}
        </p>
      </div>

      <JobOutputFields draft={draft} onChange={change} />

      <JobBudgetFields
        draft={draft}
        run={runBudgetField}
        month={monthBudgetField}
        onChange={change}
      />

      {job && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="job-adjustments">{t("form.adjustments")}</Label>
          <Textarea
            id="job-adjustments"
            value={draft.adjustments}
            maxLength={2000}
            rows={3}
            aria-describedby="job-adjustments-hint"
            onChange={(event) => change({ adjustments: event.target.value })}
          />
          <p id="job-adjustments-hint" className="text-muted-foreground text-sm">
            {t("form.adjustmentsHint")}
          </p>
        </div>
      )}

      {refused.rest && <ProblemNotice problem={refused.rest} />}

      <div className="flex gap-2">
        <Button type="submit" variant="primary" loading={pending} disabled={!valid}>
          <Check weight="bold" aria-hidden="true" />
          {t("save")}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
