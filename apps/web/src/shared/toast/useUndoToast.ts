"use client";

import { ArrowUUpLeft } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { toastError } from "./toast-error";
import { toastStore } from "./toast-store";

/** `takeBack` is a plain request, the component may be gone when the button is pressed */
export function useUndoToast(): (message: string, takeBack: () => Promise<unknown>) => void {
  const t = useTranslations("common");
  const queryClient = useQueryClient();
  return useCallback(
    (message, takeBack) => {
      const run = async (): Promise<void> => {
        try {
          await takeBack();
          toastStore.show(t("undone"));
        } catch (error: unknown) {
          toastError(error);
        }
        // an act taken back may show anywhere: lists, counters, the home screen
        await queryClient.invalidateQueries();
      };
      toastStore.show(message, {
        label: t("undo"),
        icon: ArrowUUpLeft,
        onClick: () => void run(),
      });
    },
    [t, queryClient],
  );
}
