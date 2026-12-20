"use client";

import { ArrowsClockwise, CalendarBlank, Check } from "@phosphor-icons/react";
import { getBudgetOptions, getBudgetQueryKey, setBudgetMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Segmented } from "@mosaic/ui/components/segmented";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { parseRoubles } from "./parseRoubles.ts";

type Period = "month" | "rolling30";

/** In roubles, an empty field means no limit */
export function BudgetForm({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations("usage.budget");
  const queryClient = useQueryClient();
  const budget = useQuery(getBudgetOptions());
  const save = useMutation({
    ...setBudgetMutation(),
    meta: INLINE_ERROR,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: getBudgetQueryKey() });
      onSaved();
    },
  });
  const refused = useFieldErrors(save.error, { dailyRub: {}, periodRub: {}, runRub: {} });
  const dayField = refused.field("dailyRub", "limit-day");
  const periodField = refused.field("periodRub", "limit-period");
  const runField = refused.field("runRub", "limit-run", "limit-run-hint");
  const [daily, setDaily] = useState<string | null>(null);
  const [period, setPeriod] = useState<string | null>(null);
  const [run, setRun] = useState<string | null>(null);
  const [kind, setKind] = useState<Period | null>(null);

  const dailyText = daily ?? String(budget.data?.dailyRub ?? "");
  const periodText = period ?? String(budget.data?.periodRub ?? "");
  const runText = run ?? String(budget.data?.runRub ?? "");
  const kindValue: Period = kind ?? budget.data?.period ?? "month";

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({
          body: {
            period: kindValue,
            dailyRub: parseRoubles(dailyText),
            periodRub: parseRoubles(periodText),
            runRub: parseRoubles(runText),
          },
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="limit-day">{t("daily")}</Label>
          <Input
            id="limit-day"
            {...dayField.control}
            inputMode="decimal"
            value={dailyText}
            placeholder={t("none")}
            onChange={(event) => setDaily(event.target.value)}
          />
          {dayField.error}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="limit-period">{t("period")}</Label>
          <Input
            id="limit-period"
            {...periodField.control}
            inputMode="decimal"
            value={periodText}
            placeholder={t("none")}
            onChange={(event) => setPeriod(event.target.value)}
          />
          {periodField.error}
        </div>
      </div>
      <Segmented
        label={t("periodKind")}
        value={kindValue}
        onChange={setKind}
        options={[
          { value: "month", icon: CalendarBlank, label: t("month") },
          { value: "rolling30", icon: ArrowsClockwise, label: t("rolling30") },
        ]}
      />
      <p className="text-muted-foreground text-sm">{t("hint")}</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="limit-run">{t("run")}</Label>
        <Input
          id="limit-run"
          {...runField.control}
          inputMode="decimal"
          value={runText}
          placeholder={t("none")}
          onChange={(event) => setRun(event.target.value)}
        />
        {runField.error}
        <p id="limit-run-hint" className="text-muted-foreground text-sm">
          {t("runHint")}
        </p>
      </div>
      {refused.rest && <ProblemNotice problem={refused.rest} />}
      <Button type="submit" className="self-start" loading={save.isPending}>
        <Check weight="bold" aria-hidden="true" />
        {t("save")}
      </Button>
    </form>
  );
}
