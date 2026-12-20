"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { QrCode } from "@mosaic/ui/components/qr-code";
import { TelegramLogo } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

/** the button for a Telegram on this device, the QR code for a phone next to the screen */
export function LoginBotLink({ link }: { link: string }) {
  const t = useTranslations("login");
  return (
    <div className="flex items-center gap-5">
      <QrCode value={link} label={t("qrLabel")} className="hidden size-28 shrink-0 sm:block" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Button
          variant="primary"
          size="lg"
          className="w-full"
          render={<a href={link} target="_blank" rel="noreferrer" />}
        >
          <TelegramLogo weight="fill" className="size-5" aria-hidden="true" />
          {t("openBot")}
        </Button>
        <p className="text-muted-foreground hidden text-[13px] sm:block">{t("qrHint")}</p>
      </div>
    </div>
  );
}
