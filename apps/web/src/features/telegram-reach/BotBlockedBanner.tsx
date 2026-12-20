"use client";

import { getTelegramReachOptions } from "@mosaic/api-client";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import { ArrowSquareOut, WarningCircle } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

// the block is lifted in Telegram, so the web has to look again by itself
const LOOK_AGAIN_MS = 60_000;

/** Stays while the bot cannot write to the owner, there is nothing to dismiss */
export function BotBlockedBanner() {
  const t = useTranslations("botBlocked");
  const reach = useQuery({ ...getTelegramReachOptions(), refetchInterval: LOOK_AGAIN_MS });

  if (!reach.data?.blockedSince) return null;
  const { botUsername } = reach.data;

  return (
    <section
      aria-label={t("label")}
      className="border-border flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1 border-b bg-[color-mix(in_oklab,var(--danger)_12%,transparent)] px-3 py-1.5 text-xs sm:px-5"
    >
      <WarningCircle weight="duotone" className="text-danger size-4 shrink-0" aria-hidden="true" />
      <p className="min-w-48 flex-1">
        <span className="font-medium">{t("title")}</span>{" "}
        <span className="text-muted-foreground">{t("text")}</span>
      </p>
      {botUsername && (
        <a
          href={`https://t.me/${botUsername}`}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ size: "sm" })}
        >
          <ArrowSquareOut weight="bold" aria-hidden="true" />
          {t("open")}
        </a>
      )}
    </section>
  );
}
