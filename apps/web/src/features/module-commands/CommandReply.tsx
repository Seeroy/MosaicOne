"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { DialogFooter } from "@mosaic/ui/components/ui/dialog";
import { Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** The words a module answered with, as it wrote them: plain text, never markup */
export function CommandReply({ text, onClose }: { text: string; onClose: () => void }) {
  const t = useTranslations("moduleCommands");
  return (
    <>
      <p
        className="bg-surface-warm rounded-control max-h-[50dvh] overflow-y-auto px-3.5 py-3 text-sm break-words whitespace-pre-wrap"
        role="status"
      >
        {text}
      </p>
      <DialogFooter>
        <Button autoFocus onClick={onClose}>
          <Check weight="bold" aria-hidden="true" />
          {t("close")}
        </Button>
      </DialogFooter>
    </>
  );
}
