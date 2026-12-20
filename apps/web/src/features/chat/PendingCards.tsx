"use client";

import { ConfirmCard } from "./cards/ConfirmCard";
import { DraftGroupCard } from "./cards/DraftGroupCard";
import { PlanCard } from "./cards/PlanCard";
import { QuestionCard } from "./cards/QuestionCard";
import type { useChat } from "./useChat";
import type { DraftGroups } from "./useDraftGroups.ts";

export function PendingCards({
  chat,
  groups,
  mainButtonId,
}: {
  chat: ReturnType<typeof useChat>;
  groups: DraftGroups;
  /** the draft, or the group of drafts, the Mini App main button saves */
  mainButtonId: string | null;
}) {
  return groups.units.map((unit) => {
    if (unit.kind === "group") {
      const ids = unit.cards.map((card) => card.toolCallId);
      return (
        <DraftGroupCard
          key={unit.group}
          cards={unit.cards}
          busy={ids.some((id) => chat.busy.has(id))}
          onApproveAll={() => chat.decideAll(ids)}
          onSplit={() => groups.split(unit.group)}
          mainButton={unit.group === mainButtonId}
        />
      );
    }
    const { card } = unit;
    return card.kind === "plan" && card.preview?.kind === "plan" ? (
      <PlanCard
        key={card.toolCallId}
        steps={card.preview.steps}
        busy={chat.busy.has(card.toolCallId)}
        onDecide={(approve) => chat.decide(card.toolCallId, approve)}
      />
    ) : card.kind === "ask" && card.preview?.kind === "question" ? (
      <QuestionCard
        key={card.toolCallId}
        question={card.preview}
        busy={chat.busy.has(card.toolCallId)}
        onAnswer={(answer) => chat.answer(card.toolCallId, answer)}
        onSkip={() => chat.decide(card.toolCallId, false)}
      />
    ) : (
      <ConfirmCard
        key={card.toolCallId}
        card={card}
        busy={chat.busy.has(card.toolCallId)}
        onDecide={(approve) => chat.decide(card.toolCallId, approve)}
        mainButton={card.toolCallId === mainButtonId}
      />
    );
  });
}
