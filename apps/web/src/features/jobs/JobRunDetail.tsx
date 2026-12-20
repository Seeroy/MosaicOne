"use client";

import { Plus, X } from "@phosphor-icons/react";
import {
  addJobFeedbackMutation,
  getJobRunOptions,
  type JobRun,
  listJobsQueryKey,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { Disclosure } from "@mosaic/ui/components/disclosure";

export function JobRunDetail({ jobId, run }: { jobId: string; run: JobRun }) {
  const t = useTranslations("jobs");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const detail = useQuery(getJobRunOptions({ path: { id: jobId, runId: run.id } }));
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const feedback = useMutation({
    ...addJobFeedbackMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () => {
      setNote("");
      setSent(true);
      void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
    },
  });
  const tools = detail.data?.toolCalls ?? [];
  const send = (kind: "less" | "more"): void => {
    if (note.trim() !== "") feedback.mutate({ path: { id: jobId }, body: { kind, note } });
  };

  return (
    <div className="border-border bg-surface-warm rounded-control mt-2 flex flex-col gap-3 border p-3 text-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted-foreground">{t("run.steps")}</dt>
        <dd className="font-mono tabular-nums">{run.steps}</dd>
        <dt className="text-muted-foreground">{t("run.tokens")}</dt>
        <dd className="font-mono tabular-nums">
          {format.number(run.promptTokens)} / {format.number(run.completionTokens)}
        </dd>
      </dl>

      {run.errorCode && (
        <div className="flex flex-col gap-1">
          <ProblemNotice problem={{ code: run.errorCode }} />
        </div>
      )}
      {run.drafts > 0 && (
        <p className="text-accent-text">{t("run.drafts", { count: run.drafts })}</p>
      )}

      {run.result !== "" && (
        <div className="flex flex-col gap-1">
          <h4 className="text-meta text-xs font-medium tracking-wide uppercase">
            {t("run.result")}
          </h4>
          <p className="whitespace-pre-wrap break-words">{run.result}</p>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <h4 className="text-meta text-xs font-medium tracking-wide uppercase">{t("run.tools")}</h4>
        {tools.length === 0 ? (
          <p className="text-muted-foreground">{t("run.noTools")}</p>
        ) : (
          <ol className="flex flex-col gap-1">
            {tools.map((call) => (
              <li key={call.id} className="flex flex-col">
                <span className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[13px] break-words">{call.title}</span>
                </span>
                {call.outputText !== "" && (
                  <Disclosure title={t("run.answer")} className="text-muted-foreground text-xs">
                    <p className="font-mono break-all">{call.outputText}</p>
                  </Disclosure>
                )}
              </li>
            ))}
          </ol>
        )}
        {detail.data?.conversationId && (
          <Link
            href={`/c/${detail.data.conversationId}`}
            className="text-accent-text self-start underline underline-offset-4"
          >
            {t("run.openConversation")}
          </Link>
        )}
        <FailureNotice error={detail.error} />
      </div>

      {run.status === "completed" && run.result !== "" && (
        <div className="flex flex-col gap-2">
          <h4 className="text-meta text-xs font-medium tracking-wide uppercase">
            {t("feedback.title")}
          </h4>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label={t("feedback.placeholder")}
              className="min-w-48 flex-1"
              value={note}
              maxLength={500}
              placeholder={t("feedback.placeholder")}
              onChange={(event) => {
                setNote(event.target.value);
                setSent(false);
              }}
            />
            <Button size="sm" loading={feedback.isPending} onClick={() => send("less")}>
              <X weight="bold" aria-hidden="true" />
              {t("feedback.less")}
            </Button>
            <Button size="sm" loading={feedback.isPending} onClick={() => send("more")}>
              <Plus weight="bold" aria-hidden="true" />
              {t("feedback.more")}
            </Button>
          </div>
          {sent && (
            <p className="text-muted-foreground" role="status">
              {t("feedback.saved")}
            </p>
          )}
          <FailureNotice error={feedback.error} />
        </div>
      )}
    </div>
  );
}
