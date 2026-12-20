"use client";

import type { BackgroundTask } from "@mosaic/api-client";
import { Pause, Play, Stop } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import type { useTaskActions } from "./useTaskActions.ts";

export function TaskButtons({
  task,
  actions,
}: {
  task: BackgroundTask;
  actions: ReturnType<typeof useTaskActions>;
}) {
  const t = useTranslations("background");
  if (task.status !== "active" && task.status !== "paused") return null;
  return (
    <div className="flex gap-1.5">
      {task.status === "active" ? (
        <Button size="sm" variant="ghost" disabled={actions.busy} onClick={actions.pause}>
          <Pause weight="fill" aria-hidden="true" />
          {t("pause")}
        </Button>
      ) : (
        <Button size="sm" variant="primary" disabled={actions.busy} onClick={actions.resume}>
          <Play weight="fill" aria-hidden="true" />
          {t("resume")}
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={actions.busy} onClick={actions.stop}>
        <Stop weight="fill" aria-hidden="true" />
        {t("stop")}
      </Button>
    </div>
  );
}
