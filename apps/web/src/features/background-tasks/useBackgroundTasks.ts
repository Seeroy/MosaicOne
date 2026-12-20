"use client";

import {
  type BackgroundTask,
  listBackgroundTasksOptions,
  listMessagesQueryKey,
  listPendingToolCallsQueryKey,
} from "@mosaic/api-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

const WORKING_MS = 3_000;
// a task can also start from Telegram or a card, so poll now and then
const IDLE_MS = 15_000;

const isUnfinished = (task: BackgroundTask): boolean =>
  task.status === "active" || task.status === "paused";

/** Task runs stream nothing into the chat, so a task change makes the chat refetch */
export function useBackgroundTasks(conversationId: string): BackgroundTask[] {
  const queryClient = useQueryClient();
  const query = useQuery({
    ...listBackgroundTasksOptions({ query: { conversationId } }),
    refetchInterval: (state) =>
      state.state.data?.tasks.some((task) => task.status === "active") ? WORKING_MS : IDLE_MS,
  });
  const tasks = query.data?.tasks ?? [];
  const mark = tasks
    .map((task) => `${task.id}:${task.status}:${task.stepsDone}:${task.waiting}`)
    .join("|");
  const seen = useRef<string | null>(null);

  useEffect(() => {
    if (query.data === undefined) return;
    if (seen.current !== null && seen.current !== mark) {
      const path = { id: conversationId };
      void queryClient.invalidateQueries({
        queryKey: listMessagesQueryKey({ path, query: { limit: 100 } }),
      });
      void queryClient.invalidateQueries({ queryKey: listPendingToolCallsQueryKey({ path }) });
    }
    seen.current = mark;
  }, [mark, query.data, conversationId, queryClient]);

  return tasks.filter(isUnfinished);
}
