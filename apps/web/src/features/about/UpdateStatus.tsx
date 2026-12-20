"use client";

import {
  type AboutHub,
  checkHubUpdateMutation,
  getAboutQueryKey,
  getUpdatesQueryKey,
} from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  ArrowCircleUp,
  ArrowClockwise,
  ArrowSquareOut,
  CheckCircle,
  type Icon,
  ProhibitInset,
  WarningCircle,
} from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";

const LOOK = {
  current: { icon: CheckCircle, className: "bg-success/12 text-success" },
  available: { icon: ArrowCircleUp, className: "bg-accent-soft text-accent-text" },
  unknown: { icon: WarningCircle, className: "" },
  off: { icon: ProhibitInset, className: "" },
} as const satisfies Record<AboutHub["update"]["state"], { icon: Icon; className: string }>;

/** Whether a newer version is out, and a way to ask again */
export function UpdateStatus({ about }: { about: AboutHub }) {
  const t = useTranslations("about.update");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const check = useMutation({
    ...checkHubUpdateMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: (fresh) => {
      queryClient.setQueryData(getAboutQueryKey(), fresh);
      void queryClient.invalidateQueries({ queryKey: getUpdatesQueryKey() });
    },
  });
  const { state, latest, checkedAt } = about.update;
  const { icon: StateIcon, className } = LOOK[state];
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Badge variant="secondary" className={className} aria-live="polite">
        <StateIcon weight="duotone" aria-hidden="true" />
        {state === "available" ? t("available", { version: latest?.version ?? "" }) : t(state)}
      </Badge>
      {state === "available" && latest && (
        <Button
          variant="primary"
          size="sm"
          render={<a href={latest.url} target="_blank" rel="noreferrer noopener" />}
        >
          {t("open")}
          <ArrowSquareOut weight="duotone" aria-hidden="true" />
        </Button>
      )}
      {state !== "off" && (
        <Button
          variant="ghost"
          size="sm"
          loading={check.isPending}
          onClick={() => check.mutate({})}
        >
          <ArrowClockwise weight="bold" aria-hidden="true" />
          {t("again")}
        </Button>
      )}
      {checkedAt && (
        <p className="text-meta text-xs">
          {t("checkedAt", {
            date: format.dateTime(checkedAt, {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            }),
          })}
        </p>
      )}
    </div>
  );
}
