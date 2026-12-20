"use client";

import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { GitDiff } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { MemoryChangeView } from "./MemoryChangeView";

/** "Show changes" under a line or a card about memory: the diff opens over the chat */
export function MemoryChangeLink({ toolCallId }: { toolCallId: string }) {
  const t = useTranslations("memory.change");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-accent-text focus-visible:ring-ring rounded-small inline-flex shrink-0 items-center gap-1 self-start text-xs outline-none hover:underline focus-visible:ring-2"
      >
        <GitDiff className="size-3" aria-hidden="true" />
        {t("show")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col gap-3 sm:max-w-2xl">
          <DialogTitle>{t("title")}</DialogTitle>
          {open && <MemoryChangeView toolCallId={toolCallId} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
