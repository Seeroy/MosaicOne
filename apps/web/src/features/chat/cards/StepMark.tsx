import { ArrowRight, Check } from "@phosphor-icons/react";
import type { PlanStepView } from "../events.ts";

export function StepMark({ status }: { status: PlanStepView["status"] }) {
  if (status === "done")
    return <Check weight="bold" className="text-success size-3.5" aria-hidden="true" />;
  if (status === "in_progress")
    return <ArrowRight weight="bold" className="text-accent-text size-3.5" aria-hidden="true" />;
  return <span className="bg-meta size-1.5 rounded-full" aria-hidden="true" />;
}
