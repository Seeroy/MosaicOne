"use client";

import { Trash } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { PlanStepView } from "../events.ts";
import { StepMark } from "./StepMark";

export function PlanSteps({ steps }: { steps: PlanStepView[] }) {
  const t = useTranslations("chat.plan");
  return (
    <ol className="flex flex-col gap-1.5">
      {steps.map((step, index) => (
        <li key={`${index}:${step.text}`} className="flex items-start gap-2.5 text-sm">
          <span className="mt-1 grid size-4 shrink-0 place-items-center">
            <StepMark status={step.status} />
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 break-words",
              step.status === "skipped" && "text-muted-foreground line-through",
              step.status === "in_progress" && "font-medium",
            )}
          >
            {step.text}
          </span>
          {step.action === "delete" && (
            <Trash
              weight="duotone"
              className="text-danger mt-0.5 size-4 shrink-0"
              aria-label={t("delete")}
            />
          )}
        </li>
      ))}
    </ol>
  );
}
