"use client";

import { RollingNumber } from "@mosaic/ui/components/rolling-number";
import type { UsageSummary } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { cn } from "@mosaic/ui/lib/utils";
import { PencilSimple, Warning } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { BudgetForm } from "./BudgetForm";
import { Progress } from "@mosaic/ui/components/ui/progress";

const NEAR = 80;

export function BudgetCard({
  data,
  money,
  onSaved,
}: {
  data: UsageSummary;
  money: (roubles: number) => string;
  onSaved: () => void;
}) {
  const t = useTranslations("usage.card");
  const format = useFormatter();
  const [editing, setEditing] = useState(false);
  const spent = data.period.rub;
  const limit = data.periodLimitRub;
  const share = limit !== null && limit > 0 ? Math.round((spent / limit) * 100) : null;
  const state = share === null ? null : share >= 100 ? "over" : share >= NEAR ? "near" : "fine";
  return (
    <Card id="budget" variant="warm" className="gap-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 className="text-meta text-[11px] font-semibold tracking-wide uppercase">
            {t("title")}
          </h2>
          <p className="font-mono text-3xl font-medium tracking-tight tabular-nums">
            <RollingNumber value={spent} format={money} />
            {limit !== null && <span className="text-meta text-sm"> / {money(limit)}</span>}
          </p>
        </div>
        {state && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
              state === "over" &&
                "text-danger bg-[color-mix(in_oklab,var(--danger)_14%,transparent)]",
              state === "near" && "text-accent-text bg-accent-soft",
              state === "fine" &&
                "text-success bg-[color-mix(in_oklab,var(--success)_14%,transparent)]",
            )}
          >
            {state !== "fine" && <Warning weight="bold" className="size-3" aria-hidden="true" />}
            {share}% · {t(state)}
          </span>
        )}
      </div>
      {share !== null && (
        <Progress
          value={share}
          label={t("title")}
          className="h-2"
          indicatorClassName={share >= 100 ? "bg-danger" : "bg-chart"}
        >
          <span
            className="bg-foreground/50 absolute -top-1 h-4 w-px"
            style={{ left: `${NEAR}%` }}
            aria-hidden="true"
          />
        </Progress>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground min-w-0 text-[13px]">
          {limit === null ? t("noLimit") : t("left", { left: money(Math.max(limit - spent, 0)) })}
          {data.exhaustedAt &&
            ` · ${t("until", {
              date: format.dateTime(new Date(data.exhaustedAt), { day: "numeric", month: "long" }),
            })}`}
        </p>
        <Button size="sm" onClick={() => setEditing(true)}>
          <PencilSimple weight="duotone" aria-hidden="true" />
          {t("edit")}
        </Button>
      </div>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("limits")}</DialogTitle>
          </DialogHeader>
          <BudgetForm
            onSaved={() => {
              setEditing(false);
              onSaved();
            }}
          />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
