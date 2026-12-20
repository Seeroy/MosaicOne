"use client";

import { useItemTitle } from "@mosaic/ui/lib/page-title";
import {
  deleteJobMutation,
  getJobOptions,
  getJobQueryKey,
  listJobRunsQueryKey,
  listJobsQueryKey,
  runJobNowMutation,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { ArrowLeft, Copy, PencilSimple, Play, Trash } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { type JobDraft, JobFormDialog } from "./JobFormDialog";
import { JobPauseUntil } from "./JobPauseUntil";
import { JobRunLog } from "./JobRunLog";
import { isInFlight } from "./job-status";
import { JobSwitch } from "./JobSwitch";
import { JobFacts } from "./JobFacts";
import { JobPauseNote } from "./JobPauseNote";

export function JobPage({ jobId, openRunId }: { jobId: string; openRunId: string | null }) {
  const t = useTranslations("jobs");
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useQuery({
    ...getJobOptions({ path: { id: jobId } }),
    refetchInterval: (state) => (isInFlight(state.state.data?.lastRun?.status) ? 3000 : false),
  });
  const [draft, setDraft] = useState<JobDraft | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: getJobQueryKey({ path: { id: jobId } }) });
    void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
  };
  const run = useMutation({
    ...runJobNowMutation(),
    meta: { success: t("queued"), error: false },
    onSuccess: () => {
      refresh();
      void queryClient.invalidateQueries({
        queryKey: listJobRunsQueryKey({ path: { id: jobId }, query: { limit: 30 } }),
      });
    },
  });
  const remove = useMutation({
    ...deleteJobMutation(),
    meta: { success: t("deleted"), error: false },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: listJobsQueryKey() });
      router.push("/settings/jobs");
    },
  });
  const job = query.data;
  useItemTitle(job?.title);

  return (
    <div data-under-tabbar className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 px-5 py-8">
        <Link
          href="/settings/jobs"
          transitionTypes={["nav-back"]}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1.5 self-start text-sm"
        >
          <ArrowLeft weight="bold" aria-hidden="true" />
          {t("title")}
        </Link>

        <FailureNotice error={query.error} />

        {job && (
          <>
            <header className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="min-w-0 flex-1 text-[28px] leading-tight font-semibold tracking-tight break-words">
                  {job.title}
                </h1>
                <Badge variant={job.status === "paused" ? "outline" : "secondary"}>
                  {job.status === "paused" ? t("paused") : t("active")}
                </Badge>
                <JobSwitch job={job} />
              </div>
              <JobPauseNote job={job} />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  loading={run.isPending}
                  onClick={() => run.mutate({ path: { id: job.id } })}
                >
                  <Play weight="duotone" />
                  {t("runNow")}
                </Button>
                <JobPauseUntil job={job} />
                <Button variant="ghost" onClick={() => setDraft({ kind: "edit", job })}>
                  <PencilSimple weight="duotone" />
                  {t("edit")}
                </Button>
                <Button variant="ghost" onClick={() => setDraft({ kind: "copy", job })}>
                  <Copy weight="duotone" />
                  {t("duplicate")}
                </Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
                  <Trash weight="duotone" />
                  {t("delete")}
                </Button>
              </div>
              <FailureNotice error={run.error} />
            </header>

            <Card className="gap-3 p-5">
              <h2 className="text-sm font-semibold">{t("form.instruction")}</h2>
              <p className="text-sm break-words whitespace-pre-wrap">{job.instruction}</p>
              <h2 className="text-sm font-semibold">{t("form.adjustments")}</h2>
              <p className="text-muted-foreground text-sm break-words whitespace-pre-wrap">
                {job.adjustments === "" ? t("noAdjustments") : job.adjustments}
              </p>
            </Card>

            <Card className="p-5">
              <JobFacts job={job} />
            </Card>

            <Card className="gap-3 p-5">
              <h2 className="text-sm font-semibold">{t("journal")}</h2>
              <JobRunLog jobId={job.id} openRunId={openRunId} />
            </Card>

            <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t("deleteTitle", { title: job.title })}</DialogTitle>
                  <DialogDescription>{t("deleteText")}</DialogDescription>
                </DialogHeader>
                <FailureNotice error={remove.error} />
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                    {t("cancel")}
                  </Button>
                  <Button
                    variant="destructive"
                    loading={remove.isPending}
                    onClick={() => remove.mutate({ path: { id: job.id } })}
                  >
                    <Trash weight="bold" aria-hidden="true" />
                    {t("deleteConfirm")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>
      <JobFormDialog
        draft={draft}
        onClose={() => setDraft(null)}
        onSaved={(saved) => {
          if (saved.id === jobId) refresh();
          else router.push(`/settings/jobs/${saved.id}`);
        }}
      />
    </div>
  );
}
