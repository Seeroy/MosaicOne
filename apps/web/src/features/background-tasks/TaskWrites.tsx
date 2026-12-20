"use client";

import {
  type BackgroundTaskDetail,
  getBackgroundTaskQueryKey,
  undoToolCallMutation,
} from "@mosaic/api-client";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FailureNotice } from "@/shared/errors/FailureNotice";

export function TaskWrites({
  taskId,
  writes,
}: {
  taskId: string;
  writes: BackgroundTaskDetail["writes"];
}) {
  const t = useTranslations("background.detail");
  const common = useTranslations("common");
  const chat = useTranslations("chat");
  const queryClient = useQueryClient();
  const undo = useMutation({
    ...undoToolCallMutation(),
    meta: { success: common("undone"), error: false },
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: getBackgroundTaskQueryKey({ path: { id: taskId } }),
      }),
  });

  if (writes.length === 0) return <p className="text-muted-foreground text-sm">{t("noWrites")}</p>;
  return (
    <>
      <ul className="flex flex-col gap-2">
        {writes.map((write) => (
          <li key={write.id} className="flex items-start gap-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] break-words">{write.title}</span>
              <span className="text-muted-foreground text-xs">
                {t(`writeStatus.${write.status}`)}
                {write.withoutCard && ` · ${chat("withoutCard")}`}
              </span>
            </span>
            {write.undoable && (
              <Button
                size="sm"
                variant="ghost"
                disabled={undo.isPending}
                onClick={() => undo.mutate({ path: { id: write.id } })}
              >
                <ArrowCounterClockwise weight="bold" aria-hidden="true" />
                {t("undo")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <FailureNotice error={undo.error} />
    </>
  );
}
