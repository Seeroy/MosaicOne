"use client";

import { CaretDown, ListChecks, X } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { PlanSteps } from "./cards/PlanSteps";
import type { PlanStepView } from "./events.ts";
import { Button } from "@mosaic/ui/components/ui/button";
import { Progress } from "@mosaic/ui/components/ui/progress";

const isOver = (step: PlanStepView): boolean => step.status === "done" || step.status === "skipped";

export function PlanFloat({
  steps,
  running,
  onDismiss,
}: {
  steps: PlanStepView[];
  running: boolean;
  onDismiss: () => void;
}) {
  const t = useTranslations("chat.plan");
  const [open, setOpen] = useState(false);
  const list = useId();
  const done = steps.filter(isOver).length;
  // a finished plan has nothing left to show once the run is over
  if (steps.length === 0 || (done === steps.length && !running)) return null;
  const current =
    steps.find((step) => step.status === "in_progress") ?? steps.find((step) => !isOver(step));
  return (
    <div className="pointer-events-none absolute inset-x-0 top-2 z-10 mx-auto flex w-full max-w-[760px] justify-end px-3 sm:px-5">
      <section
        aria-label={t("title")}
        className="bg-surface-solid border-border rounded-control pointer-events-auto flex w-full flex-col border shadow-(--elev-card) sm:w-80"
      >
        <div className="flex items-center">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={list}
            onClick={() => setOpen(!open)}
            className="focus-visible:ring-ring rounded-control flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 px-3 py-2 text-left outline-none focus-visible:ring-2"
          >
            <ListChecks
              weight="duotone"
              className="text-accent-text size-5 shrink-0"
              aria-hidden="true"
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-muted-foreground text-xs font-medium">
                {t("progress", { done, total: steps.length })}
              </span>
              <span className="truncate text-sm">{current?.text ?? t("finished")}</span>
            </span>
            <CaretDown
              weight="bold"
              className={cn(
                "text-muted-foreground size-3 shrink-0 transition-transform motion-reduce:transition-none",
                open && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
          {!running && (
            <Button
              variant="ghost"
              size="icon"
              className="mr-1 size-11 shrink-0"
              aria-label={t("dismiss")}
              onClick={onDismiss}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
        <Progress
          value={done}
          max={steps.length}
          className="mx-3 h-1"
          indicatorClassName="bg-chart"
        />
        <div id={list} hidden={!open} className="max-h-[45dvh] overflow-y-auto px-3 pt-3">
          <PlanSteps steps={steps} />
        </div>
        <span className="h-2" aria-hidden="true" />
      </section>
    </div>
  );
}
