"use client";

import { Checks, ListChecks } from "@phosphor-icons/react";
import { CardShell } from "@mosaic/ui/components/chat/card-shell";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import { MemoryChangeLink } from "@/features/memory/MemoryChangeLink";
import { type CardView, proposesMemory } from "../chat-state.ts";
import { CardPreview } from "./CardPreview";

/** The writes of one step as one card: all of them at once, or taken apart into their own cards */
export function DraftGroupCard({
  cards,
  busy,
  onApproveAll,
  onSplit,
  mainButton = false,
}: {
  cards: readonly CardView[];
  busy: boolean;
  onApproveAll: () => void;
  onSplit: () => void;
  /** in the Mini App the native main button confirms them all */
  mainButton?: boolean;
}) {
  const t = useTranslations("chat");
  return (
    <CardShell overline={t("drafts", { count: cards.length })}>
      <ul className="divide-border flex flex-col divide-y">
        {cards.map((card) => (
          <li key={card.toolCallId} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
            <p className="text-[15px] font-medium break-words">{card.title}</p>
            <CardPreview preview={card.preview} />
            {proposesMemory(card.name) && <MemoryChangeLink toolCallId={card.toolCallId} />}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        {!mainButton && (
          <Button size="sm" variant="primary" loading={busy} onClick={onApproveAll}>
            <Checks weight="bold" aria-hidden="true" />
            {t("group.approveAll")}
          </Button>
        )}
        <Button size="sm" variant="ghost" disabled={busy} onClick={onSplit}>
          <ListChecks weight="bold" aria-hidden="true" />
          {t("group.oneByOne")}
        </Button>
      </div>
    </CardShell>
  );
}
