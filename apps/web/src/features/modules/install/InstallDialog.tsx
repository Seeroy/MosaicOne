"use client";

import { listModulePackagesOptions } from "@mosaic/api-client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { StepUpForm } from "@/features/security/StepUpForm";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { useToast } from "@/shared/toast/useToast";
import { AgreeToAll } from "./AgreeToAll";
import { BatchEntry } from "./BatchEntry";
import { BatchFooter } from "./BatchFooter";
import type { Batch } from "./model.ts";
import { useInstallBatch } from "./useInstallBatch.ts";

/** One window for every picked or dropped file: read, answered, then installed in the order they need */
export function InstallDialog({
  batch,
  open,
  onClose,
}: {
  batch: Batch | null;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("modules.install");
  const locale = useLanguage();
  const toast = useToast();
  const run = useInstallBatch(batch);
  const installed = useQuery(listModulePackagesOptions());
  const running = run.phase === "running";

  const nameOf = (moduleId: string): string => {
    for (const entry of run.entries) {
      if (entry.kind === "ready" && entry.review.moduleId === moduleId) {
        return entry.review.name[locale];
      }
    }
    return (
      installed.data?.packages.find((item) => item.moduleId === moduleId)?.name[locale] ?? moduleId
    );
  };

  const submit = async (): Promise<void> => {
    const outcomes = await run.start();
    const [only, ...others] = [...outcomes.values()];
    // a single file that went in cleanly leaves nothing to read, so the window goes and a toast speaks
    if (run.entries.length !== 1 || others.length > 0 || only?.kind !== "installed") return;
    const { module, promotion } = only;
    if (module.status === "error") return;
    if (promotion.kind !== "none" && promotion.kind !== "trusted") return;
    toast.show(t(module.official ? "official" : "installed", { name: module.name[locale] }));
    onClose();
  };

  const done = [...run.outcomes.values()].filter((outcome) => outcome.kind === "installed").length;

  return (
    <Dialog
      open={open}
      disablePointerDismissal={running}
      onOpenChange={(next) => !next && !running && onClose()}
    >
      <DialogContent
        className="flex max-h-[90dvh] flex-col gap-4 sm:max-w-xl"
        showCloseButton={!running}
      >
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("hint")}</DialogDescription>
        </DialogHeader>
        <AgreeToAll batch={run} />
        <ul className="-mx-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2 py-1">
          {run.entries.map((entry) => (
            <BatchEntry key={entry.key} entry={entry} batch={run} nameOf={nameOf} />
          ))}
        </ul>
        {run.locked && (
          <div className="flex flex-col gap-2">
            <ProblemNotice problem={run.locked.problem} />
            <StepUpForm onOpened={() => run.locked?.answer(true)} />
          </div>
        )}
        <p role="status" className="text-muted-foreground text-sm empty:hidden">
          {run.phase === "reviewing" && t("checking")}
          {run.phase === "choosing" &&
            run.unanswered.length > 0 &&
            t("needsConsent", {
              names: run.unanswered
                .flatMap((entry) => (entry.kind === "ready" ? [entry.review.name[locale]] : []))
                .join(", "),
            })}
          {run.phase === "choosing" && run.ready === 0 && t("nothing")}
          {(running || run.phase === "finished") &&
            t("progress", { done, total: run.outcomes.size })}
        </p>
        <BatchFooter batch={run} onSubmit={() => void submit()} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}
