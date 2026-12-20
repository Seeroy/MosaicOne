"use client";

import {
  finishTourMutation,
  getTourQueryKey,
  passTourStepMutation,
  restartTourMutation,
  type Tour,
} from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { toastStore } from "@/shared/toast/toast-store";
import { showTour } from "./tour-view.ts";

// one request at a time, so quick steps save in order
const SCOPE = { id: "tour" };

export function useTourActions() {
  const t = useTranslations("tour");
  const queryClient = useQueryClient();
  const keep = (tour: Tour): void => {
    queryClient.setQueryData(getTourQueryKey(), tour);
  };
  const options = { scope: SCOPE, onSuccess: keep, meta: QUIET_SUCCESS };
  const pass = useMutation({ ...passTourStepMutation(), ...options });
  const finish = useMutation({ ...finishTourMutation(), ...options });
  const restart = useMutation({
    ...restartTourMutation(),
    ...options,
    onSuccess: (tour) => {
      keep(tour);
      showTour({ kind: "intro" });
    },
  });

  // the palette keeps it in its items, so it must be stable
  const { mutate: startOver } = restart;
  const again = useCallback((): void => startOver({}), [startOver]);

  return {
    pass: (step: string): void => pass.mutate({ body: { step } }),
    close: (skipped: boolean): void => {
      // close at once, whatever the hub answers
      showTour({ kind: "closed" });
      if (skipped) toastStore.show(t("skipped"));
      finish.mutate({ body: { skipped } });
    },
    restart: again,
    restarting: restart.isPending,
  };
}
