"use client";

import { getHomeLayoutQueryKey, pinHomeWidgetMutation, updateHomeLayout } from "@mosaic/api-client";
import { PushPin } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { useToast } from "@/shared/toast/useToast";
import { useUndoToast } from "@/shared/toast/useUndoToast";

/** A pinned view redraws on the main screen without a model (ADR-0045) */
export function PinViewButton({ toolCallId }: { toolCallId: string }) {
  const t = useTranslations("home.widgets");
  const queryClient = useQueryClient();
  const toast = useToast();
  const offerUndo = useUndoToast();
  const pin = useMutation({
    ...pinHomeWidgetMutation(),
    onSuccess: (pinned) => {
      queryClient.setQueryData(getHomeLayoutQueryKey(), pinned.board);
      if (pinned.alreadyThere) toast.show(t("alreadyPinned"));
      else
        offerUndo(t("pinned", { name: pinned.title }), () =>
          updateHomeLayout({ body: pinned.previous, throwOnError: true }),
        );
    },
    meta: QUIET_SUCCESS,
  });
  return (
    <button
      type="button"
      disabled={pin.isPending}
      onClick={() => pin.mutate({ body: { toolCallId } })}
      className="text-accent-text hover:underline focus-visible:ring-ring rounded-small inline-flex self-start items-center gap-1 text-xs outline-none focus-visible:ring-2 disabled:opacity-50 pointer-coarse:min-h-11"
    >
      <PushPin weight="duotone" className="size-3.5" aria-hidden="true" />
      {t("pin")}
    </button>
  );
}
