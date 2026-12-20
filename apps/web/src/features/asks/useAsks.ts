"use client";

import {
  answerAskMutation,
  answerAskValueMutation,
  type Ask,
  type AskConfirm,
  type AskRecord,
  type AskResult,
  confirmAskCardMutation,
  decideAskMutation,
  listAsksOptions,
  recordAskFormMutation,
  undoModuleDraftMutation,
  type AskDecision,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";
import { useUndoToast } from "@/shared/toast/useUndoToast";

const POLL_MS = 30_000;
/** while an answer is being processed the card may appear any second */
const SORTING_MS = 2_000;
const NONE: Ask[] = [];

export type AsksState = ReturnType<typeof useAsks>;

/** Only the owner's answer writes anything (ADR-0052) */
export function useAsks() {
  const t = useTranslations("asks");
  const queryClient = useQueryClient();
  const offerUndo = useUndoToast();
  const query = useQuery({
    ...listAsksOptions(),
    refetchInterval: (current) =>
      current.state.data?.asks.some((ask) => ask.status === "working") ? SORTING_MS : POLL_MS,
  });
  const decision = useMutation({ ...decideAskMutation(), meta: OWN_FEEDBACK });
  const value = useMutation({ ...answerAskValueMutation(), meta: OWN_FEEDBACK });
  const form = useMutation({ ...recordAskFormMutation(), meta: OWN_FEEDBACK });
  const words = useMutation({ ...answerAskMutation(), meta: OWN_FEEDBACK });
  const card = useMutation({ ...confirmAskCardMutation(), meta: OWN_FEEDBACK });
  const undo = useMutation({ ...undoModuleDraftMutation(), meta: OWN_FEEDBACK });
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ id: string; problem: Problem } | null>(null);

  const act = async (id: string, work: () => Promise<AskResult | void>): Promise<boolean> => {
    setProblem(null);
    setBusy(id);
    try {
      const result = await work();
      const draftId = result?.draftId;
      if (draftId) offerUndo(t("saved"), () => undo.mutateAsync({ path: { id: draftId } }));
      return true;
    } catch (error: unknown) {
      setProblem({ id, problem: toProblem(error) });
      return false;
    } finally {
      setBusy(null);
      // an answer may have written a record, which any screen may show
      await queryClient.invalidateQueries();
    }
  };

  return {
    asks: query.data?.asks ?? NONE,
    busy,
    problem,
    decide: (id: string, answer: AskDecision["decision"]) =>
      act(id, () => decision.mutateAsync({ path: { id }, body: { decision: answer } })),
    value: (id: string, text: string) =>
      act(id, () => value.mutateAsync({ path: { id }, body: { value: text } })),
    record: (id: string, body: AskRecord) =>
      act(id, () => form.mutateAsync({ path: { id }, body })),
    answer: (id: string, text: string) =>
      act(id, async () => {
        await words.mutateAsync({ path: { id }, body: { text } });
      }),
    confirm: (id: string, body: AskConfirm) =>
      act(id, () => card.mutateAsync({ path: { id }, body })),
  };
}
