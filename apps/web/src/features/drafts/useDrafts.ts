"use client";

import {
  decideToolCallMutation,
  type HomeDrafts,
  listHomeDraftsOptions,
  listHomeDraftsQueryKey,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";
import { toastStore } from "@/shared/toast/toast-store";

export type Draft = HomeDrafts["drafts"][number];

/** Confirmable outside the chat, deletions ask twice, plans and questions need the chat */
export const canSaveAtOnce = (draft: Draft): boolean => draft.call.kind === "write";

export function useDrafts() {
  const queryClient = useQueryClient();
  const common = useTranslations("common");
  const home = useTranslations("home");
  const query = useQuery({ ...listHomeDraftsOptions(), refetchInterval: 60_000 });
  const mutation = useMutation({ ...decideToolCallMutation(), meta: OWN_FEEDBACK });
  const [busy, setBusy] = useState<readonly string[]>([]);
  const [problem, setProblem] = useState<Problem | null>(null);

  const decide = async (ids: readonly string[], approve: boolean): Promise<void> => {
    setProblem(null);
    setBusy(ids);
    try {
      // one at a time, two writes of one module must not race
      let failed = false;
      for (const id of ids) {
        const call = await mutation.mutateAsync({ path: { id }, body: { approve } });
        failed ||= call.status === "error";
      }
      // the card leaves the list either way, only the toast tells a failed write from a saved one
      if (failed)
        toastStore.push({
          type: "error",
          message: home("draftFailed"),
          description: home("draftFailedHint"),
        });
      else if (approve) toastStore.show(common("saved"));
    } catch (error: unknown) {
      setProblem(toProblem(error));
    } finally {
      setBusy([]);
      await queryClient.invalidateQueries({ queryKey: listHomeDraftsQueryKey() });
      // a confirmed draft may change anything on screen
      await queryClient.invalidateQueries();
    }
  };

  return {
    drafts: query.data?.drafts ?? [],
    isLoading: query.isPending,
    error: query.error,
    busy,
    problem,
    decide,
  };
}
