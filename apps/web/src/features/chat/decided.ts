import type { ToolActivity } from "@mosaic/api-client";
import { type CardKind, changesMemory, proposesMemory } from "./chat-state.ts";
import { PreviewSchema } from "./events.ts";

export type DecidedOutcome = "done" | "declined" | "failed" | "expired" | "undone";

export interface DecidedCardView {
  toolCallId: string;
  title: string;
  kind: CardKind;
  outcome: DecidedOutcome;
  /** the question of a question card */
  question: string | null;
  /** how many steps a plan had */
  steps: number | null;
  /** the owner's answer to a question */
  answer: string | null;
  undoable: boolean;
  /** a memory call whose two texts can still be compared */
  comparable: boolean;
}

const OUTCOMES = {
  ok: "done",
  error: "failed",
  declined: "declined",
  expired: "expired",
  undone: "undone",
} as const satisfies Record<Exclude<ToolActivity["status"], "pending">, DecidedOutcome>;

/** a write that ran kept its versions, a refused one is compared with the file; a deletion that ran keeps neither */
const comparable = ({ name, status }: ToolActivity): boolean => {
  if (status === "error") return false;
  return status === "ok" || status === "undone" ? changesMemory(name) : proposesMemory(name);
};

/** null for calls without a card and for pending ones */
export function decidedCard(call: ToolActivity): DecidedCardView | null {
  if (call.card === null || call.status === "pending" || call.kind === "read") return null;
  const preview = PreviewSchema.nullable().catch(null).parse(call.card.preview);
  return {
    toolCallId: call.id,
    title: call.title,
    kind: call.kind,
    outcome: OUTCOMES[call.status],
    question: preview?.kind === "question" ? preview.question : null,
    steps: preview?.kind === "plan" ? preview.steps.length : null,
    answer: call.card.answer,
    undoable: call.undoable,
    comparable: comparable(call),
  };
}
