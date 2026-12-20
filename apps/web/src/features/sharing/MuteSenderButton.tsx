"use client";

import type { SharePerson } from "@mosaic/api-client";
import { confirmDialog } from "@mosaic/ui/modals";
import { Button } from "@mosaic/ui/components/ui/button";
import { BellSlash } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useShareActions } from "./useShareActions";

/** Stops offers from one person: what waits from them goes away, new ones never arrive */
export function MuteSenderButton({ sender }: { sender: SharePerson }) {
  const t = useTranslations("sharing");
  const actions = useShareActions();

  const mute = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t("muteConfirm", { name: sender.name }),
      description: t("muteConfirmHint"),
      confirmLabel: t("muteAction"),
      destructive: true,
    });
    if (confirmed) actions.mute.mutate({ path: { id: sender.id } });
  };

  return (
    <Button
      size="sm"
      variant="ghost"
      className="max-w-full self-start"
      loading={actions.mute.isPending}
      onClick={() => void mute()}
    >
      <BellSlash weight="bold" aria-hidden="true" />
      <span className="truncate">{t("mute", { name: sender.name })}</span>
    </Button>
  );
}
