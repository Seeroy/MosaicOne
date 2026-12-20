"use client";

import { ClockCountdown } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { clearDraft, currentDraft } from "@/features/chat/useDraft.ts";
import { FinishedTasks } from "./FinishedTasks";
import { TaskForm } from "./TaskForm";

export function BackgroundButton({ conversationId }: { conversationId: string }) {
  const t = useTranslations("background");
  const [open, setOpen] = useState(false);
  // composer text at the moment the form was opened, used as the goal
  const [typed, setTyped] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTyped(currentDraft(conversationId).trim());
          setOpen(true);
        }}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs outline-none focus-visible:ring-2 pointer-coarse:py-2"
      >
        <ClockCountdown weight="duotone" className="size-3.5" aria-hidden="true" />
        {t("run")}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("form.title")}</DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          {open && (
            <>
              <TaskForm
                conversationId={conversationId}
                initialGoal={typed}
                onDone={() => {
                  // the text became the task, so the field is cleared
                  if (typed !== "") clearDraft(conversationId);
                  setOpen(false);
                }}
                onCancel={() => setOpen(false)}
              />
              <FinishedTasks conversationId={conversationId} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
