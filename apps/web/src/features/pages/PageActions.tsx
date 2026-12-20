"use client";

import { getHomeLayoutQueryKey, pinHomePageMutation, updateHomeLayout } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Eraser, PushPin } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { useToast } from "@/shared/toast/useToast";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { ClearPageDialog } from "./ClearPageDialog";

export function PageActions({ artifactId }: { artifactId: string }) {
  const t = useTranslations("pages");
  const widgets = useTranslations("home.widgets");
  const queryClient = useQueryClient();
  const toast = useToast();
  const offerUndo = useUndoToast();
  const [clearing, setClearing] = useState(false);
  const pin = useMutation({
    ...pinHomePageMutation(),
    onSuccess: (pinned) => {
      queryClient.setQueryData(getHomeLayoutQueryKey(), pinned.board);
      if (pinned.alreadyThere) toast.show(t("alreadyPinned"));
      else
        offerUndo(widgets("pinned", { name: pinned.title }), () =>
          updateHomeLayout({ body: pinned.previous, throwOnError: true }),
        );
    },
    meta: QUIET_SUCCESS,
  });
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={widgets("pin")}
        title={widgets("pin")}
        disabled={pin.isPending}
        onClick={() => pin.mutate({ body: { artifactId } })}
      >
        <PushPin weight="regular" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t("clear")}
        title={t("clear")}
        onClick={() => setClearing(true)}
      >
        <Eraser weight="regular" />
      </Button>
      <ClearPageDialog artifactId={artifactId} open={clearing} onClose={() => setClearing(false)} />
    </>
  );
}
