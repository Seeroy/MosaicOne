"use client";

import type { BackgroundTask } from "@mosaic/api-client";
import { ClockCountdown, Info } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { TaskButtons } from "./TaskButtons";
import { TaskDetail } from "./TaskDetail";
import { TaskProgress } from "./TaskProgress";
import { useTaskActions } from "./useTaskActions.ts";

export function TaskRow({ task }: { task: BackgroundTask }) {
  const t = useTranslations("background");
  const actions = useTaskActions(task.id);
  const [open, setOpen] = useState(false);

  return (
    <li className="bg-card rounded-card flex flex-col gap-1.5 px-3 py-2 shadow-sm">
      <div className="flex items-center gap-2">
        <ClockCountdown
          weight="duotone"
          className="text-accent-text size-4 shrink-0"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{task.title}</span>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("details")}
          onClick={() => setOpen(true)}
        >
          <Info weight="bold" />
        </Button>
      </div>
      <TaskProgress task={task} />
      <TaskButtons task={task} actions={actions} />
      {actions.problem && <ProblemNotice problem={actions.problem} />}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{task.title}</DialogTitle>
          </DialogHeader>
          {open && <TaskDetail task={task} />}
        </DialogContent>
      </Dialog>
    </li>
  );
}
