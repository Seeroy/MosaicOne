"use client";

import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";
import type { FieldState } from "@/shared/errors/useFieldErrors";
import type { JobDraft } from "./job-draft.ts";

export function JobBudgetFields({
  draft,
  run,
  month,
  onChange,
}: {
  draft: JobDraft;
  run: FieldState;
  month: FieldState;
  onChange: (change: Partial<JobDraft>) => void;
}) {
  const t = useTranslations("jobs");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="job-run-budget">{t("form.runBudget")}</Label>
        <Input
          id="job-run-budget"
          inputMode="decimal"
          value={draft.runBudget}
          placeholder={t("noLimit")}
          onChange={(event) => onChange({ runBudget: event.target.value })}
          {...run.control}
        />
        {run.error}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="job-month-budget">{t("form.monthBudget")}</Label>
        <Input
          id="job-month-budget"
          inputMode="decimal"
          value={draft.monthBudget}
          placeholder={t("noLimit")}
          onChange={(event) => onChange({ monthBudget: event.target.value })}
          {...month.control}
        />
        {month.error}
      </div>
      <p className="text-muted-foreground text-sm sm:col-span-2">{t("form.budgetHint")}</p>
    </div>
  );
}
