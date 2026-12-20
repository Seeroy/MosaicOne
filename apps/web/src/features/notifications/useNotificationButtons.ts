"use client";

import {
  type Notification,
  runNotificationActionMutation,
  undoModuleDraftMutation,
} from "@mosaic/api-client";
import { ArrowUUpLeft } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { appPathOf } from "@/shared/telegram/paths.ts";
import { toastError } from "@/shared/toast/toast-error";
import { toastStore } from "@/shared/toast/toast-store.ts";
import { asked } from "./asked-store.ts";

export type NotificationButton = NonNullable<Notification["actions"]>[number];

/** Opens a screen or runs a tool under the write policy */
export function useNotificationButtons(onLeave?: () => void) {
  const t = useTranslations("moduleHost");
  const words = useTranslations("notifications");
  const router = useRouter();
  const queryClient = useQueryClient();
  const run = useMutation({ ...runNotificationActionMutation(), meta: OWN_FEEDBACK });
  const undo = useMutation({ ...undoModuleDraftMutation(), meta: OWN_FEEDBACK });

  const takeBack = async (id: string): Promise<void> => {
    try {
      await undo.mutateAsync({ path: { id } });
      toastStore.show(t("undone"));
    } catch (error: unknown) {
      toastError(error);
    }
    await queryClient.invalidateQueries();
  };

  const press = async (item: Notification, button: NotificationButton): Promise<void> => {
    if (button.navigate !== undefined) {
      const path = appPathOf(button.navigate);
      if (path === null) return;
      router.push(path);
      onLeave?.();
      return;
    }
    try {
      const answer = await run.mutateAsync({ path: { id: item.id, index: button.index } });
      const draft = answer.draft;
      switch (answer.outcome) {
        case "confirm":
          asked.set(draft);
          onLeave?.();
          break;
        case "done":
          toastStore.show(
            t("done"),
            draft
              ? { label: t("undo"), icon: ArrowUUpLeft, onClick: () => void takeBack(draft.id) }
              : undefined,
          );
          break;
        case "unchanged":
          toastStore.show(words("nothingToDo"));
          break;
        default:
          answer.outcome satisfies never;
      }
    } catch (error: unknown) {
      toastError(error);
    }
    // a button may change anything on screen, including the notification
    await queryClient.invalidateQueries();
  };

  return { press, busy: run.isPending };
}
