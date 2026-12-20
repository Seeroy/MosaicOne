"use client";

import type { BackgroundTask } from "@mosaic/api-client";
import { useFormatter, useTranslations } from "next-intl";
import { Progress } from "@mosaic/ui/components/ui/progress";

export function TaskProgress({ task }: { task: BackgroundTask }) {
  const t = useTranslations("background");
  const format = useFormatter();
  const rub = (value: number): string => format.number(value, { maximumFractionDigits: 2 });
  const state = task.reason ? t(`reason.${task.reason}`) : t(`status.${task.status}`);

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground text-xs">
        <span className="text-foreground font-medium">{state}</span>
        {" · "}
        {task.stepsTotal > 0
          ? t("steps", { done: task.stepsDone, total: task.stepsTotal })
          : t("planning")}
        {" · "}
        {t("spent", { spent: rub(task.spentRub), limit: rub(task.budgetRub) })}
        {task.unpriced && ` (${t("estimate")})`}
        {" · "}
        {t("runs", { runs: task.runs, max: task.maxRuns })}
        {task.waiting > 0 && ` · ${t("waiting", { count: task.waiting })}`}
      </p>
      <Progress
        value={task.stepsDone}
        max={Math.max(task.stepsTotal, 1)}
        label={t("progress")}
        className="h-1"
        trackClassName="bg-surface-warm"
      />
    </div>
  );
}
