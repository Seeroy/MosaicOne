"use client";

import {
  ArrowUUpLeft,
  CheckCircle,
  ClockCountdown,
  type Icon,
  WarningCircle,
  XCircle,
} from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { MemoryChangeLink } from "@/features/memory/MemoryChangeLink";
import type { DecidedCardView, DecidedOutcome } from "./decided.ts";

const MARKS = {
  done: { icon: CheckCircle, tone: "text-success" },
  declined: { icon: XCircle, tone: "text-muted-foreground" },
  failed: { icon: WarningCircle, tone: "text-danger" },
  expired: { icon: ClockCountdown, tone: "text-muted-foreground" },
  undone: { icon: ArrowUUpLeft, tone: "text-muted-foreground" },
} as const satisfies Record<DecidedOutcome, { icon: Icon; tone: string }>;

/** An answered card folded to one line in history */
export function DecidedCard({
  card,
  onUndo,
}: {
  card: DecidedCardView;
  onUndo: (toolCallId: string) => void;
}) {
  const t = useTranslations("chat.decided");
  const mark = MARKS[card.outcome];
  const Mark = mark.icon;
  const what =
    card.kind === "plan" ? t("steps", { count: card.steps ?? 0 }) : (card.question ?? card.title);
  const group = card.kind === "plan" ? "plan" : card.kind === "ask" ? "ask" : "act";
  return (
    <div className="border-border bg-surface-solid rounded-control flex max-w-full items-start gap-2.5 border px-3 py-2 text-sm">
      <Mark weight="fill" className={cn("mt-0.5 size-4 shrink-0", mark.tone)} aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-muted-foreground text-xs font-medium">{t(`${group}.${card.outcome}`)}</p>
        <p className="line-clamp-2 break-words" title={what}>
          {what}
        </p>
        {card.answer !== null && (
          <p className="text-accent-text break-words">
            {t("answer")} {card.answer}
          </p>
        )}
        {card.comparable && <MemoryChangeLink toolCallId={card.toolCallId} />}
      </div>
      {card.undoable && (
        <button
          type="button"
          onClick={() => onUndo(card.toolCallId)}
          className="text-accent-text focus-visible:ring-ring rounded-small ml-auto inline-flex shrink-0 items-center gap-1 text-xs outline-none hover:underline focus-visible:ring-2"
        >
          <ArrowUUpLeft className="size-3" aria-hidden="true" />
          {t("undo")}
        </button>
      )}
    </div>
  );
}
