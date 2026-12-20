"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { Plus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";

export function TagDialog({
  open,
  onClose,
  onApply,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (tag: string) => void;
  busy: boolean;
}) {
  const t = useTranslations("artifacts");
  const common = useTranslations("common");
  const [tag, setTag] = useState("");
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("addTag")}</DialogTitle>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (tag.trim() !== "") onApply(tag.trim());
          }}
        >
          <Input
            value={tag}
            onChange={(event) => setTag(event.target.value)}
            placeholder={t("tagPlaceholder")}
            aria-label={t("tagPlaceholder")}
            maxLength={40}
            autoFocus
          />
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {common("cancel")}
            </Button>
            <Button variant="primary" type="submit" loading={busy} disabled={tag.trim() === ""}>
              <Plus weight="bold" aria-hidden="true" />
              {t("tagApply")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
