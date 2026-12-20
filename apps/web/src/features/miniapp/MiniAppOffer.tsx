"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Eye, HardDrives, Plugs, PuzzlePiece, UserPlus } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { HelloCard } from "@/features/onboarding/HelloCard.tsx";

/** What the person agrees to, in full, before an account is made */
export function MiniAppOffer({
  pending,
  onAccept,
  onDecline,
}: {
  pending: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const t = useTranslations("miniApp.join");
  const hello = useTranslations("onboarding.hello");
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <Card className="gap-1 p-5">
        <h1 className="text-xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground text-sm">{t("text")}</p>
      </Card>
      <ul className="flex flex-col gap-3">
        <HelloCard icon={PuzzlePiece} title={hello("modules.title")} text={hello("modules.text")} />
        <HelloCard icon={Plugs} title={hello("ai.title")} text={hello("ai.text")} />
        <HelloCard icon={Eye} title={hello("sees.title")} text={hello("sees.text")} />
        <HelloCard icon={HardDrives} title={hello("server.title")} text={hello("server.text")} />
      </ul>
      <div className="flex flex-col gap-2">
        <Button variant="primary" size="lg" loading={pending} onClick={onAccept}>
          <UserPlus weight="bold" aria-hidden="true" />
          {t("accept")}
        </Button>
        <Button variant="ghost" disabled={pending} onClick={onDecline}>
          {t("decline")}
        </Button>
      </div>
    </div>
  );
}
