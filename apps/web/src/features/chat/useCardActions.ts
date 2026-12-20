"use client";

import {
  type AnswerQuestionBody,
  answerQuestionMutation,
  decideToolCallMutation,
  runViewActionMutation,
  undoToolCallMutation,
} from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type Dispatch, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import type { Problem } from "@/shared/api/problem";
import { useToast } from "@/shared/toast/useToast";
import type { ChatAction } from "./chat-state.ts";
import type { ChatApi } from "./useChat.ts";

type CardActions = Pick<
  ChatApi,
  "decide" | "decideAll" | "answer" | "undo" | "runViewAction" | "busy"
> & {
  /** cards decided here, hidden before the history is read again */
  resolved: ReadonlySet<string>;
};

export function useCardActions({
  dispatch,
  refresh,
  fail,
  setProblem,
}: {
  dispatch: Dispatch<ChatAction>;
  refresh: () => Promise<void>;
  fail: (error: unknown) => void;
  setProblem: (problem: Problem | null) => void;
}): CardActions {
  const [resolved, setResolved] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const decideMutation = useMutation({ ...decideToolCallMutation(), meta: OWN_FEEDBACK });
  const answerMutation = useMutation({ ...answerQuestionMutation(), meta: OWN_FEEDBACK });
  const undoMutation = useMutation({ ...undoToolCallMutation(), meta: OWN_FEEDBACK });
  const viewActionMutation = useMutation({ ...runViewActionMutation(), meta: OWN_FEEDBACK });
  const t = useTranslations("chat");
  const toast = useToast();

  const mark = (id: string, on: boolean): void =>
    setBusy((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const settle = (toolCallId: string, continuationRunId: string | null | undefined): void => {
    setResolved((current) => new Set(current).add(toolCallId));
    // a run that is going stays on screen, the one that carries on waits for its turn
    if (continuationRunId) dispatch({ type: "attach", runId: continuationRunId });
  };

  const decided = (toolCallId: string) => ({
    onSuccess: (result: { continuationRunId?: string | null }) => {
      settle(toolCallId, result.continuationRunId);
      void refresh();
    },
    onError: fail,
    onSettled: () => mark(toolCallId, false),
  });

  return {
    resolved,
    busy,
    decide: (toolCallId: string, approve: boolean) => {
      mark(toolCallId, true);
      decideMutation.mutate({ path: { id: toolCallId }, body: { approve } }, decided(toolCallId));
    },
    decideAll: (toolCallIds) => {
      for (const id of toolCallIds) mark(id, true);
      // one after another, in the order the agent made them
      const all = async (): Promise<void> => {
        for (const id of toolCallIds) {
          try {
            const result = await decideMutation.mutateAsync({
              path: { id },
              body: { approve: true },
            });
            settle(id, result.continuationRunId);
          } catch (error: unknown) {
            fail(error);
          } finally {
            mark(id, false);
          }
        }
        await refresh();
      };
      void all().catch(fail);
    },
    answer: (toolCallId: string, body: AnswerQuestionBody) => {
      mark(toolCallId, true);
      answerMutation.mutate({ path: { id: toolCallId }, body }, decided(toolCallId));
    },
    undo: (toolCallId: string) => {
      undoMutation.mutate(
        { path: { id: toolCallId } },
        {
          onSuccess: () => {
            dispatch({ type: "undone", toolCallId });
            void refresh();
          },
          onError: fail,
        },
      );
    },
    runViewAction: async (toolCallId, action) => {
      setProblem(null);
      try {
        const { outcome } = await viewActionMutation.mutateAsync({
          path: { id: toolCallId },
          body: { action },
        });
        if (outcome === "failed") toast.show(t("viewActionFailed"));
        else if (outcome === "pending") toast.show(t("viewActionPending"));
        // the view, the new "Undo" line and a pending card come from history
        await refresh();
      } catch (error: unknown) {
        fail(error);
      }
    },
  };
}
