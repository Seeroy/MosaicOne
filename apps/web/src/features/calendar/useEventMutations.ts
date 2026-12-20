"use client";

import {
  createCalendarEventMutation,
  deleteCalendarEvent,
  deleteCalendarEventMutation,
  updateCalendarEventMutation,
} from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { refreshCalendar } from "./useCalendar.ts";

/** Every success refreshes the grid, says so and closes the form */
export function useEventMutations(onClose: () => void) {
  const t = useTranslations("calendar");
  const offerUndo = useUndoToast();
  const queryClient = useQueryClient();
  const done = (): void => {
    void refreshCalendar(queryClient);
    onClose();
  };
  return {
    create: useMutation({
      ...createCalendarEventMutation(),
      meta: OWN_FEEDBACK,
      onSuccess: (event) => {
        void refreshCalendar(queryClient);
        offerUndo(t("event.created"), () =>
          deleteCalendarEvent({
            path: { id: event.id },
            query: { scope: "all" },
            throwOnError: true,
          }),
        );
        onClose();
      },
    }),
    update: useMutation({
      ...updateCalendarEventMutation(),
      meta: { success: t("event.saved"), error: false },
      onSuccess: done,
    }),
    remove: useMutation({
      ...deleteCalendarEventMutation(),
      meta: { success: t("event.deleted"), error: false },
      onSuccess: done,
    }),
  };
}
