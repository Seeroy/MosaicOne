"use client";

import {
  getBackgroundTaskQueryKey,
  listBackgroundTasksQueryKey,
  pauseBackgroundTaskMutation,
  resumeBackgroundTaskMutation,
  setBackgroundTaskLevelMutation,
  stopBackgroundTaskMutation,
  type ConfirmationLevel,
} from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";

export function useTaskActions(taskId: string) {
  const queryClient = useQueryClient();
  const path = { id: taskId };
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: listBackgroundTasksQueryKey().slice(0, 1) });
    void queryClient.invalidateQueries({ queryKey: getBackgroundTaskQueryKey({ path }) });
  };
  const pause = useMutation({
    ...pauseBackgroundTaskMutation(),
    onSettled: refresh,
    meta: OWN_FEEDBACK,
  });
  const resume = useMutation({
    ...resumeBackgroundTaskMutation(),
    onSettled: refresh,
    meta: OWN_FEEDBACK,
  });
  const stop = useMutation({
    ...stopBackgroundTaskMutation(),
    onSettled: refresh,
    meta: OWN_FEEDBACK,
  });
  const level = useMutation({
    ...setBackgroundTaskLevelMutation(),
    onSettled: refresh,
    meta: OWN_FEEDBACK,
  });
  const error = pause.error ?? resume.error ?? stop.error ?? level.error;

  return {
    pause: () => pause.mutate({ path }),
    resume: () => resume.mutate({ path }),
    stop: () => stop.mutate({ path }),
    setLevel: (next: ConfirmationLevel) => level.mutate({ path, body: { level: next } }),
    busy: pause.isPending || resume.isPending || stop.isPending,
    problem: error ? toProblem(error) : null,
  };
}
