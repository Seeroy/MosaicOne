"use client";

import type { CreatedInvite } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Check } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { InviteLink } from "./InviteLink";

/** The links are in the answer that made the invitation and nowhere else */
export function InviteResult({ made, onClose }: { made: CreatedInvite; onClose: () => void }) {
  const t = useTranslations("users.invite.result");
  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("title")}</DialogTitle>
        <DialogDescription>{t("once")}</DialogDescription>
      </DialogHeader>
      <InviteLink
        title={t("bot.title")}
        hint={t("bot.hint")}
        link={made.botLink}
        qrLabel={t("bot.qr")}
      />
      {made.miniAppLink !== null && (
        <InviteLink
          title={t("miniApp.title")}
          hint={t("miniApp.hint")}
          link={made.miniAppLink}
          qrLabel={t("miniApp.qr")}
        />
      )}
      <DialogFooter>
        <Button variant="primary" onClick={onClose}>
          <Check weight="bold" aria-hidden="true" />
          {t("done")}
        </Button>
      </DialogFooter>
    </>
  );
}
