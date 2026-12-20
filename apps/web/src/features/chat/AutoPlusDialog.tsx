"use client";

import { WarningOctagon } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";

export function AutoPlusDialog({
  open,
  onClose,
  onEnable,
}: {
  open: boolean;
  onClose: () => void;
  onEnable: () => void;
}) {
  const t = useTranslations("chat.confirmationLevel");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WarningOctagon weight="duotone" className="text-danger size-5" aria-hidden="true" />
            {t("warningTitle")}
          </DialogTitle>
          <DialogDescription>{t("warning")}</DialogDescription>
        </DialogHeader>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="destructive" onClick={onEnable}>
            {t("enable")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
