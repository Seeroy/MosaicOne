"use client";

import { Check, PencilSimple } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import type { PlanStepView } from "../events.ts";
import { CardShell } from "@mosaic/ui/components/chat/card-shell";
import { PlanSteps } from "./PlanSteps";

/** With `onDecide` the plan waits for approval */
export function PlanCard({
  steps,
  onDecide,
  busy = false,
}: {
  steps: PlanStepView[];
  onDecide?: (approve: boolean) => void;
  busy?: boolean;
}) {
  const t = useTranslations("chat.plan");
  return (
    <CardShell overline={t("overline")}>
      {onDecide && <p className="text-muted-foreground text-xs">{t("needsApproval")}</p>}
      <PlanSteps steps={steps} />
      {onDecide && (
        <div className="flex gap-2">
          <Button size="sm" variant="primary" loading={busy} onClick={() => onDecide(true)}>
            <Check weight="bold" aria-hidden="true" />
            {t("approve")}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDecide(false)}>
            <PencilSimple weight="bold" aria-hidden="true" />
            {t("change")}
          </Button>
        </div>
      )}
    </CardShell>
  );
}
