"use client";

import {
  askSearchMutation,
  cancelSearchQuestionMutation,
  getSearchAnswerOptions,
  getSearchAskStatusOptions,
  type SearchAnswer,
  type SearchAskStatus,
} from "@mosaic/api-client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { type OverLimitPrompt, useOverLimit } from "@/features/chat/useOverLimit.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";

const POLL_MS = 700;
const MIN_LENGTH = 2;

type UnavailableReason = Extract<SearchAskStatus["reason"], "disabled" | "not_configured">;

type AskView =
  | { kind: "idle" }
  | { kind: "unavailable"; reason: UnavailableReason }
  | { kind: "consent"; prompt: OverLimitPrompt }
  | { kind: "waiting" }
  | { kind: "answer"; answer: NonNullable<SearchAnswer["answer"]> }
  | { kind: "failed"; problem: Problem };

export interface Ask {
  /** whether the typed words can be asked */
  possible: boolean;
  view: AskView;
  ask(): void;
  /** whether there is a question the api already holds, so it can be taken back */
  cancellable: boolean;
  cancel(): void;
}

type Asked =
  | { question: string; kind: "sent"; id: string }
  | { question: string; kind: "refused"; problem: Problem }
  | { question: string; kind: "unavailable"; reason: UnavailableReason }
  | { question: string; kind: "sending" };

/** Sent on demand and polled until the worker answers */
export function useAsk(open: boolean, query: string): Ask {
  const question = query.trim();
  const status = useQuery({ ...getSearchAskStatusOptions(), enabled: open });
  const send = useMutation({ ...askSearchMutation(), meta: OWN_FEEDBACK });
  const stop = useMutation({ ...cancelSearchQuestionMutation(), meta: OWN_FEEDBACK });
  const { prompt, guard } = useOverLimit();
  const [asked, setAsked] = useState<Asked | null>(null);
  // an answer is hidden once the words change
  const current = asked?.question === question ? asked : null;
  const id = current?.kind === "sent" ? current.id : null;
  const result = useQuery({
    ...getSearchAnswerOptions({ path: { id: id ?? "" } }),
    enabled: id !== null,
    refetchInterval: (state) => {
      const seen = state.state.data?.status;
      const over = seen === "done" || seen === "failed" || seen === "cancelled";
      return over || state.state.error ? false : POLL_MS;
    },
  });

  const ask = (): void => {
    if (question.length < MIN_LENGTH || current?.kind === "sending") return;
    const reason = status.data?.reason;
    if (reason === "disabled" || reason === "not_configured") {
      setAsked({ question, kind: "unavailable", reason });
      return;
    }
    setAsked({ question, kind: "sending" });
    guard((consent) => send.mutateAsync({ body: { question, ...consent } }))
      .then((accepted) => setAsked(accepted ? { question, kind: "sent", id: accepted.id } : null))
      .catch((error: unknown) =>
        setAsked({ question, kind: "refused", problem: toProblem(error) }),
      );
  };

  const cancel = (): void => {
    if (current?.kind !== "sent") return;
    stop
      .mutateAsync({ path: { id: current.id } })
      .then(() => setAsked(null))
      .catch((error: unknown) =>
        setAsked({ question, kind: "refused", problem: toProblem(error) }),
      );
  };

  const view = (): AskView => {
    if (current === null) return { kind: "idle" };
    switch (current.kind) {
      case "unavailable":
        return { kind: "unavailable", reason: current.reason };
      case "refused":
        return { kind: "failed", problem: current.problem };
      case "sending":
        return prompt ? { kind: "consent", prompt } : { kind: "waiting" };
      case "sent": {
        if (result.error) return { kind: "failed", problem: toProblem(result.error) };
        const state = result.data;
        if (state?.status === "done" && state.answer) {
          return { kind: "answer", answer: state.answer };
        }
        if (state?.status === "cancelled") return { kind: "idle" };
        if (state?.status === "failed") {
          return { kind: "failed", problem: toProblem(state.error) };
        }
        return { kind: "waiting" };
      }
      default:
        return current satisfies never;
    }
  };

  return {
    possible: question.length >= MIN_LENGTH,
    view: view(),
    cancellable: current?.kind === "sent",
    ask,
    cancel,
  };
}
