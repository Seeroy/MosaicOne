"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { AddSkillWays } from "./AddSkillWays.tsx";

export function AddSkillDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("extensions.add");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent tall className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("skillTitle")}</DialogTitle>
          <DialogDescription>{t("skillHint")}</DialogDescription>
        </DialogHeader>
        {open && <AddSkillWays onAdded={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
