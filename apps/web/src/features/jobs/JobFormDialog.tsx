"use client";

import type { Job, JobTemplateList } from "@mosaic/api-client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { JobForm } from "./JobForm";

export type JobDraft =
  | { kind: "new" }
  | { kind: "edit"; job: Job }
  | { kind: "copy"; job: Job }
  | { kind: "template"; template: JobTemplateList["templates"][number] };

/** The form is mounted only while open, so it starts fresh */
export function JobFormDialog({
  draft,
  onClose,
  onSaved,
}: {
  draft: JobDraft | null;
  onClose: () => void;
  onSaved?: ((job: Job) => void) | undefined;
}) {
  const t = useTranslations("jobs");
  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {draft?.kind === "edit" ? t("form.editTitle") : t("form.createTitle")}
          </DialogTitle>
        </DialogHeader>
        {draft && (
          <JobForm
            job={draft.kind === "edit" ? draft.job : null}
            from={
              draft.kind === "copy"
                ? {
                    ...draft.job,
                    title: t("form.copyOf", { title: draft.job.title }).slice(0, 120),
                  }
                : draft.kind === "template"
                  ? draft.template
                  : undefined
            }
            onCancel={onClose}
            onDone={(saved) => {
              onClose();
              onSaved?.(saved);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
