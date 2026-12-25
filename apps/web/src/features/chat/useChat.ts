"use client";

import {
  type AnswerQuestionBody,
  dismissConversationPlanMutation,
  getConversationPlanOptions,
  getConversationPlanQueryKey,
  listMessagesOptions,
  listConversationsQueryKey,
  listMessagesQueryKey,
  listPendingToolCallsOptions,
  listPendingToolCallsQueryKey,
  getConversationContextQueryKey,
  regenerateAnswerMutation,
  sendMessageMutation,
  stopRunMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Action } from "@mosaic/renderer";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useMiniApp } from "@/shared/telegram/useMiniApp";
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { isArtifactQuery } from "@/features/artifacts/useArtifacts.ts";
import { toProblem, type Problem } from "@/shared/api/problem";
import { type CardView, chatReducer, isRunning, type LiveRun } from "./chat-state.ts";
import type { AgentEventView, PlanStepView } from "./events.ts";
import { chatRows } from "./chat-history.ts";
import { pendingCards } from "./pending-cards.ts";
import { useCardActions } from "./useCardActions.ts";
import { type OverLimitPrompt, useOverLimit } from "./useOverLimit.ts";
import { useRunStream } from "./useRunStream.ts";
import { forgetSmoothText } from "./useSmoothText.ts";
import type { Talk } from "./parts.ts";
import { type PartActions, useParts } from "./useParts.ts";
import { useTargetMessage } from "./useTargetMessage.ts";
import { startedRuns, useStartedRun } from "./started-runs.ts";
import type { MessageView } from "./MessageRow";

export interface ChatApi {
  messages: MessageView[];
  loading: boolean;
  live: LiveRun | null;
  running: boolean;
  /** message the chat was opened at from a search */
  target: string | null;
  /** how the main conversation is split into parts; null in a chat */
  talk: Talk | null;
  parts: PartActions;
  /** true when the shown part of the talk ends before its newest message */
  hasNewer: boolean;
  showLatest(): void;
  /** live and stored pending cards, without duplicates */
  cards: CardView[];
  plan: PlanStepView[] | null;
  dismissPlan(): void;
  /** error of an owner request (send, decide), not of a run */
  problem: Problem | null;
  busy: ReadonlySet<string>;
  /** `screen` is the screen the side panel is open beside */
  send(text: string, attachmentIds?: string[], screen?: string, restore?: () => void): void;
  /** question waiting for consent over a spending limit */
  overLimit: OverLimitPrompt | null;
  /** the old answer stays as variant 1 */
  regenerate(model?: { providerId: string; model: string }): void;
  /** true while the last thing in the chat is an answer that may be made again */
  canRegenerate: boolean;
  selectVariant(groupId: string, index: number): void;
  stop(): void;
  decide(toolCallId: string, approve: boolean): void;
  /** "Yes to all" on a card of several drafts */
  decideAll(toolCallIds: readonly string[]): void;
  answer(toolCallId: string, answer: AnswerQuestionBody): void;
  undo(toolCallId: string): void;
  /** presses a `tool` or `open` button of the view a call showed */
  runViewAction(
    toolCallId: string,
    action: Extract<Action, { tool: string } | { open: string }>,
  ): Promise<void>;
  retry(): void;
}

const WORKING_REFRESH_MS = 3000;

export function useChat(conversationId: string): ChatApi {
  const queryClient = useQueryClient();
  const path = { id: conversationId };
  const [live, dispatch] = useReducer(chatReducer, null);
  const [problem, setProblem] = useState<Problem | null>(null);
  // chosen variant of regenerated answers, by group id
  const [chosen, setChosen] = useState<ReadonlyMap<string, number>>(new Map());

  const { target, leave } = useTargetMessage();
  const messagesQuery = useQuery({
    ...listMessagesOptions({
      path,
      query: { limit: 100, ...(target !== null && { around: target }) },
    }),
    // a picture still being drawn arrives with no run to follow
    refetchInterval: (query) =>
      query.state.data?.toolCalls.some((call) => call.working) ? WORKING_REFRESH_MS : false,
  });
  const hasNewer = messagesQuery.data?.hasNewer ?? false;
  const activeRunId = messagesQuery.data?.activeRunId ?? null;
  const interruptedRunId = messagesQuery.data?.interruptedRunId ?? null;
  const pendingQuery = useQuery(listPendingToolCallsOptions({ path }));
  const planQuery = useQuery(getConversationPlanOptions({ path }));
  const dismissPlanMutation = useMutation(dismissConversationPlanMutation());

  const refresh = useCallback(async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: listMessagesQueryKey({ path, query: { limit: 100 } }),
      }),
      queryClient.invalidateQueries({ queryKey: listPendingToolCallsQueryKey({ path }) }),
      queryClient.invalidateQueries({ queryKey: getConversationPlanQueryKey({ path }) }),
      queryClient.invalidateQueries({ queryKey: getConversationContextQueryKey({ path }) }),
      // the title of a new chat is written after its first answer
      queryClient.invalidateQueries({ queryKey: listConversationsQueryKey().slice(0, 1) }),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryClient, conversationId]);

  const liveRunId = live?.runId;
  const onEvent = useCallback(
    (event: AgentEventView): void => {
      dispatch({ type: "event", event });
      // a retry starts the text over
      if (event.type === "model.retry" && liveRunId !== undefined) forgetSmoothText(liveRunId);
      // the side panel or the library may show this artifact
      if (event.type === "tool.finished" && event.artifact) {
        void queryClient.invalidateQueries({
          predicate: (query) => isArtifactQuery(query.queryKey),
        });
      }
      if (event.type === "run.finished") {
        // the stored answer takes over the text, "Undo" lines and the error stay until the next message
        void refresh();
      }
    },
    [refresh, queryClient, liveRunId],
  );
  useRunStream(liveRunId ?? null, onEvent);

  // after a reload or on another device, follow the running run from its first event
  useEffect(() => {
    if (activeRunId !== null) dispatch({ type: "attach", runId: activeRunId });
  }, [activeRunId]);
  // a cut off run is followed too, its stream ends at once with the error and retry
  useEffect(() => {
    if (interruptedRunId !== null) dispatch({ type: "attach", runId: interruptedRunId });
  }, [interruptedRunId]);

  const started = useStartedRun(conversationId);
  useEffect(() => {
    if (started === null) return;
    dispatch({ type: "start", runId: started });
    startedRuns.drop(conversationId);
    void refresh();
  }, [started, conversationId, refresh]);

  const fail = (error: unknown): void => setProblem(toProblem(error));
  // marks messages sent from Telegram for history, audit and statistics
  const channel = useMiniApp() === null ? ("web" as const) : ("miniapp" as const);
  const sendMutation = useMutation({ ...sendMessageMutation(), meta: OWN_FEEDBACK });
  const regenerateMutation = useMutation({ ...regenerateAnswerMutation(), meta: OWN_FEEDBACK });
  const stopMutation = useMutation({ ...stopRunMutation(), meta: OWN_FEEDBACK });
  const { prompt: overLimit, guard } = useOverLimit();

  const send = useCallback(
    (text: string, attachmentIds: string[] = [], screen?: string, restore?: () => void): void => {
      setProblem(null);
      // own messages go to the end of the talk, so jump there
      leave();
      const body = { text, channel, attachmentIds, ...(screen !== undefined && { screen }) };
      const post = async (): Promise<void> => {
        const sent = await guard((consent) =>
          sendMutation.mutateAsync({ path, body: { ...body, ...consent } }),
        );
        // declined, put the words back into the input
        if (sent === null) {
          restore?.();
          return;
        }
        // a queued message leaves the run that is going on screen, the history names it
        if (!sent.queued) dispatch({ type: "start", runId: sent.runId });
        void queryClient.invalidateQueries({
          queryKey: listMessagesQueryKey({ path, query: { limit: 100 } }),
        });
        // the first message names a new chat, and any message moves it up the list
        void queryClient.invalidateQueries({ queryKey: listConversationsQueryKey().slice(0, 1) });
      };
      void post().catch(fail);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, queryClient, sendMutation, channel, leave, guard],
  );

  const regenerate = (model?: { providerId: string; model: string }): void => {
    setProblem(null);
    const again = async (): Promise<void> => {
      const sent = await guard((consent) =>
        regenerateMutation.mutateAsync({ path, body: { ...(model && { model }), ...consent } }),
      );
      if (sent === null) return;
      dispatch({ type: "start", runId: sent.runId });
      void refresh();
    };
    void again().catch(fail);
  };

  const actions = useCardActions({ dispatch, refresh, fail, setProblem });

  const parts = useParts(
    conversationId,
    async () => {
      setProblem(null);
      // plan and error of the last run belong to the previous part
      dispatch({ type: "clear" });
      leave();
      await refresh();
    },
    fail,
  );

  const messages = useMemo(
    () => chatRows(messagesQuery.data, chosen, target),
    [messagesQuery.data, chosen, target],
  );

  const lastStored = messagesQuery.data?.messages.at(-1);
  const canRegenerate =
    !hasNewer &&
    lastStored?.role === "assistant" &&
    lastStored.channel !== "decision" &&
    // background task reports cannot be regenerated
    lastStored.channel !== "task" &&
    !isRunning(live);

  const cards = useMemo(
    () => pendingCards(live?.cards ?? [], pendingQuery.data?.toolCalls ?? [], actions.resolved),
    [live?.cards, pendingQuery.data, actions.resolved],
  );

  const lastUserText = useMemo(
    () =>
      messages.findLast((message) => message.role === "user" && message.channel !== "decision")
        ?.text ?? "",
    [messages],
  );

  return {
    messages,
    loading: messagesQuery.isPending,
    live,
    running: isRunning(live),
    target,
    talk: messagesQuery.data?.talk ?? null,
    parts,
    hasNewer,
    showLatest: leave,
    cards,
    plan: live?.plan ?? planQuery.data?.steps ?? null,
    dismissPlan: () => {
      dismissPlanMutation.mutate(
        { path },
        {
          onSuccess: () => {
            dispatch({ type: "plan.dismissed" });
            queryClient.setQueryData(getConversationPlanQueryKey({ path }), { steps: null });
          },
        },
      );
    },
    problem,
    busy: actions.busy,
    overLimit,
    send,
    regenerate,
    canRegenerate,
    selectVariant: (groupId, index) => setChosen((current) => new Map(current).set(groupId, index)),
    stop: () => {
      if (live) stopMutation.mutate({ path: { id: live.runId } }, { onError: fail });
    },
    decide: actions.decide,
    decideAll: actions.decideAll,
    answer: actions.answer,
    undo: actions.undo,
    runViewAction: actions.runViewAction,
    retry: () => {
      if (lastUserText !== "") send(lastUserText);
    },
  };
}
