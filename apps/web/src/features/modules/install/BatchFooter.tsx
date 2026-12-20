"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { DialogFooter } from "@mosaic/ui/components/ui/dialog";
import { ArrowClockwise, Check, Stop } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { InstallBatch } from "./useInstallBatch.ts";

export function BatchFooter({
  batch,
  onSubmit,
  onClose,
}: {
  batch: InstallBatch;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("modules.install");
  const common = useTranslations("common");
  if (batch.phase === "running") {
    return (
      <DialogFooter>
        <Button variant="ghost" onClick={batch.stop}>
          <Stop weight="duotone" aria-hidden="true" />
          {t("stop")}
        </Button>
      </DialogFooter>
    );
  }
  if (batch.phase === "finished") {
    const left = batch.entries.some((entry) => batch.outcomes.get(entry.key)?.kind !== "installed");
    return (
      <DialogFooter>
        {left && (
          <Button variant="ghost" onClick={batch.recheck}>
            <ArrowClockwise weight="bold" aria-hidden="true" />
            {t("recheck")}
          </Button>
        )}
        <Button variant="primary" onClick={onClose}>
          {t("close")}
        </Button>
      </DialogFooter>
    );
  }
  const reviewing = batch.phase === "reviewing";
  return (
    <DialogFooter>
      <Button variant="ghost" onClick={onClose}>
        {common("cancel")}
      </Button>
      <Button
        variant="primary"
        loading={reviewing}
        disabled={batch.ready === 0 || batch.unanswered.length > 0}
        onClick={onSubmit}
      >
        <Check weight="bold" aria-hidden="true" />
        {batch.ready > 1 ? t("submitMany", { count: batch.ready }) : t("submit")}
      </Button>
    </DialogFooter>
  );
}
