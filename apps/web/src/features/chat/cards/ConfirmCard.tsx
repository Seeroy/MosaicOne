"use client";

import { Play, X } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { CardPreview } from "./CardPreview";
import { MemoryChangeLink } from "@/features/memory/MemoryChangeLink";
import { type CardView, proposesMemory } from "../chat-state.ts";
import { CardShell } from "@mosaic/ui/components/chat/card-shell";

export function ConfirmCard({
  card,
  busy,
  onDecide,
  mainButton = false,
}: {
  card: CardView;
  busy: boolean;
  onDecide: (approve: boolean) => void;
  /** in the Mini App the native main button confirms, the card keeps only "Decline" */
  mainButton?: boolean;
}) {
  const t = useTranslations("chat.confirm");
  const destructive = card.kind === "destructive";
  return (
    <CardShell overline={t("overline")} tone={destructive ? "danger" : "accent"}>
      <p className="text-[15px] font-medium break-words">{card.title}</p>
      <CardPreview preview={card.preview} />
      {proposesMemory(card.name) && <MemoryChangeLink toolCallId={card.toolCallId} />}
      {destructive && <p className="text-muted-foreground text-xs">{t("destructiveHint")}</p>}
      <div className="flex gap-2">
        {!mainButton && (
          <Button
            size="sm"
            variant={destructive ? "destructive" : "primary"}
            loading={busy}
            onClick={() => onDecide(true)}
          >
            <Play weight="bold" aria-hidden="true" />
            {t("run")}
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDecide(false)}>
          <X weight="bold" aria-hidden="true" />
          {t("decline")}
        </Button>
      </div>
    </CardShell>
  );
}
