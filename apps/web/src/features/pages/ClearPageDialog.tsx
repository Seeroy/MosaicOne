"use client";

import { clearPageStorageMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

/** Saved data is deleted for good, so confirm first */
export function ClearPageDialog({
  artifactId,
  open,
  onClose,
}: {
  artifactId: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("pages");
  const common = useTranslations("common");
  const clear = useMutation({
    ...clearPageStorageMutation(),
    meta: { success: t("cleared") },
    onSuccess: () => {
      onClose();
    },
  });
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("clearTitle")}</DialogTitle>
          <DialogDescription>{t("clearBody")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {common("cancel")}
          </Button>
          <Button
            variant="destructive"
            loading={clear.isPending}
            onClick={() => clear.mutate({ path: { id: artifactId } })}
          >
            {t("clearAction")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
