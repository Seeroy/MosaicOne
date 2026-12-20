"use client";

import { ArrowUUpLeft, ChatCircleDots, ClockCounterClockwise } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useFormatter, useTranslations } from "next-intl";
import type { Divider } from "./parts.ts";

export function PartDivider({
  divider,
  onRejoin,
}: {
  divider: Divider;
  onRejoin: (partId: string) => void;
}) {
  const t = useTranslations("conversationParts.part");
  const format = useFormatter();
  const isNew = divider.kind === "new";
  const Icon = isNew ? ChatCircleDots : ClockCounterClockwise;
  const { partId } = divider;
  return (
    <div className="text-muted-foreground flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
      <span className="bg-border hidden h-px flex-1 sm:block" aria-hidden="true" />
      <p className="flex items-center gap-1.5">
        <Icon weight="duotone" className="text-accent-text size-3.5" aria-hidden="true" />
        {isNew || divider.since === null
          ? t("new")
          : t("resumed", {
              date: format.dateTime(divider.since, { day: "numeric", month: "long" }),
            })}
      </p>
      {divider.canRejoin && partId !== null && (
        <Button variant="ghost" size="sm" onClick={() => onRejoin(partId)}>
          <ArrowUUpLeft weight="bold" aria-hidden="true" />
          {t("rejoin")}
        </Button>
      )}
      <span className="bg-border hidden h-px flex-1 sm:block" aria-hidden="true" />
    </div>
  );
}
