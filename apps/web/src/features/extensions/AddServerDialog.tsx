"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { AddServerWays } from "./AddServerWays";

export type Way = "registry" | "url" | "command";

export function AddServerDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations("extensions.add");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent tall className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t("serverTitle")}</DialogTitle>
          <DialogDescription>{t("serverHint")}</DialogDescription>
        </DialogHeader>
        {/* mounted only while open, so it starts from the search each time */}
        {open && <AddServerWays onAdded={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
