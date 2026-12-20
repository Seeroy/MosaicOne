"use client";

import {
  getHomeLayoutOptions,
  getHomeLayoutQueryKey,
  type HomeChange,
  updateHomeLayout,
  updateHomeLayoutMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { previewOf, snapshotOf } from "./board-model";

/** Changes apply at once, then save, with undo */
export function useHomeBoard() {
  const queryClient = useQueryClient();
  const query = useQuery(getHomeLayoutOptions());
  const offerUndo = useUndoToast();
  const save = useMutation({
    ...updateHomeLayoutMutation(),
    meta: OWN_FEEDBACK,
    // two quick changes must reach the api in order
    scope: { id: "home-layout" },
    onSuccess: (board) => queryClient.setQueryData(getHomeLayoutQueryKey(), board),
    onError: () => void queryClient.invalidateQueries({ queryKey: getHomeLayoutQueryKey() }),
  });

  const change = (next: HomeChange, done: string): void => {
    const board = query.data;
    if (!board) return;
    const before = snapshotOf(board, next);
    queryClient.setQueryData(getHomeLayoutQueryKey(), previewOf(board, next));
    void commit(next, before, done);
  };

  // `mutate` drops callbacks when the next change starts, and every change owes an undo
  const commit = async (next: HomeChange, before: HomeChange, done: string): Promise<void> => {
    try {
      await save.mutateAsync({ body: next });
    } catch {
      // the error is already shown through `onError` and `save.error`
      return;
    }
    offerRestore(done, before);
  };

  const offerRestore = (done: string, before: HomeChange): void => {
    offerUndo(done, () => updateHomeLayout({ body: before, throwOnError: true }));
  };

  return {
    board: query.data,
    error: query.error ?? save.error,
    saving: save.isPending,
    change,
    offerRestore,
  };
}
