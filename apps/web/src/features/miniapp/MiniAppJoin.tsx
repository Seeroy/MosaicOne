"use client";

import { acceptInvitationMutation, checkInvitationMutation } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { DoorOpen, LinkBreak } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { MiniAppFailure } from "./MiniAppFailure";
import { MiniAppNotice } from "./MiniAppNotice";
import { MiniAppOffer } from "./MiniAppOffer";
import { MiniAppSplash } from "./MiniAppSplash";

/** The way in for somebody with an invitation and no account */
export function MiniAppJoin({ initData, onJoined }: { initData: string; onJoined: () => void }) {
  const t = useTranslations("miniApp.join");
  const check = useMutation({ ...checkInvitationMutation(), meta: OWN_FEEDBACK });
  const accept = useMutation({ ...acceptInvitationMutation(), meta: OWN_FEEDBACK });
  const [declined, setDeclined] = useState(false);
  const { mutate } = check;
  const idle = check.isIdle;
  useEffect(() => {
    if (idle) mutate({ body: { initData } });
  }, [idle, mutate, initData]);

  const error = check.error ?? accept.error;
  if (error) {
    const again = (): void => {
      check.reset();
      accept.reset();
    };
    return <MiniAppFailure error={error} onRetry={again} />;
  }
  if (!check.data) return <MiniAppSplash />;
  if (check.data.state === "dead")
    return <MiniAppNotice icon={LinkBreak} title={t("dead.title")} text={t("dead.text")} />;
  if (declined)
    return (
      <MiniAppNotice icon={DoorOpen} title={t("declined.title")} text={t("declined.text")}>
        <Button variant="outline" onClick={() => setDeclined(false)}>
          {t("declined.back")}
        </Button>
      </MiniAppNotice>
    );
  return (
    <MiniAppOffer
      pending={accept.isPending || accept.isSuccess}
      onAccept={() => accept.mutate({ body: { initData } }, { onSuccess: onJoined })}
      onDecline={() => setDeclined(true)}
    />
  );
}
