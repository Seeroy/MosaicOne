"use client";

import type { SharePerson } from "@mosaic/api-client";
import { PersonAvatar } from "@mosaic/ui/components/person-avatar";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useShareActions } from "./useShareActions";

/** A person whose offers do not reach this account, with the way to hear from them again */
export function MutedSenderRow({ sender }: { sender: SharePerson }) {
  const t = useTranslations("sharing");
  const actions = useShareActions();

  return (
    <li className="bg-surface-solid border-border rounded-control flex items-center gap-3 border px-3.5 py-3 shadow-sm">
      <PersonAvatar name={sender.name} src={sender.avatar} className="size-8 text-xs" />
      <p className="min-w-0 flex-1 truncate text-[15px] leading-snug font-medium">{sender.name}</p>
      <Button
        size="sm"
        variant="secondary"
        aria-label={t("unmuteLabel", { name: sender.name })}
        loading={actions.unmute.isPending}
        onClick={() => actions.unmute.mutate({ path: { id: sender.id } })}
      >
        <ArrowCounterClockwise weight="bold" aria-hidden="true" />
        {t("unmute")}
      </Button>
    </li>
  );
}
