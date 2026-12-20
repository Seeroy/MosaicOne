"use client";

import { setSpendingLimitMutation, type UsageTarget, type SpendingLimit } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { Check } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { parseRoubles } from "./parseRoubles.ts";

export type LimitScope = SpendingLimit["scope"];

/** In roubles, both empty removes the limits */
export function SpendingLimitForm({
  scope,
  target,
  onSaved,
}: {
  scope: LimitScope;
  target: UsageTarget;
  onSaved: () => void;
}) {
  const t = useTranslations("usage.targets");
  const save = useMutation({
    ...setSpendingLimitMutation(),
    onSuccess: onSaved,
    meta: INLINE_ERROR,
  });
  const refused = useFieldErrors(save.error, { dailyRub: {}, periodRub: {} });
  const dayField = refused.field("dailyRub", "target-day");
  const periodField = refused.field("periodRub", "target-period");
  const [daily, setDaily] = useState(String(target.dailyLimitRub ?? ""));
  const [period, setPeriod] = useState(String(target.periodLimitRub ?? ""));

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate({
          body: {
            scope,
            key: target.key,
            dailyRub: parseRoubles(daily),
            periodRub: parseRoubles(period),
          },
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="target-day">{t("daily")}</Label>
          <Input
            id="target-day"
            {...dayField.control}
            inputMode="decimal"
            value={daily}
            placeholder={t("none")}
            onChange={(event) => setDaily(event.target.value)}
          />
          {dayField.error}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="target-period">{t("periodLimit")}</Label>
          <Input
            id="target-period"
            {...periodField.control}
            inputMode="decimal"
            value={period}
            placeholder={t("none")}
            onChange={(event) => setPeriod(event.target.value)}
          />
          {periodField.error}
        </div>
      </div>
      <p className="text-muted-foreground text-sm">{t(`hint.${scope}`)}</p>
      {refused.rest && <ProblemNotice problem={refused.rest} />}
      <Button type="submit" className="self-start" loading={save.isPending}>
        <Check weight="bold" aria-hidden="true" />
        {t("save")}
      </Button>
    </form>
  );
}
