"use client";

import {
  decideModuleDraftMutation,
  listModuleDraftsOptions,
  type ModuleDraft,
  updateModuleDraftMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";
import { toastStore } from "@/shared/toast/toast-store";

export type Payload = ModuleDraft["payload"];

export function useModuleDrafts() {
  const queryClient = useQueryClient();
  const common = useTranslations("common");
  const query = useQuery({ ...listModuleDraftsOptions(), refetchInterval: 60_000 });
  const decision = useMutation({ ...decideModuleDraftMutation(), meta: OWN_FEEDBACK });
  const update = useMutation({ ...updateModuleDraftMutation(), meta: OWN_FEEDBACK });
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ id: string; problem: Problem } | null>(null);

  const act = async (id: string, work: () => Promise<unknown>): Promise<boolean> => {
    setProblem(null);
    setBusy(id);
    try {
      await work();
      return true;
    } catch (error: unknown) {
      setProblem({ id, problem: toProblem(error) });
      return false;
    } finally {
      setBusy(null);
      // a saved draft may change anything on screen, a failed one now has a reason
      await queryClient.invalidateQueries();
    }
  };

  return {
    drafts: query.data?.drafts ?? [],
    error: query.error,
    busy,
    problem,
    clearProblem: () => setProblem(null),
    decide: (id: string, approve: boolean) =>
      act(id, async () => {
        await decision.mutateAsync({ path: { id }, body: { approve } });
        // a declined draft is seen leaving, a saved one has to be told apart from it
        if (approve) toastStore.show(common("saved"));
      }),
    change: (id: string, payload: Payload) =>
      act(id, () => update.mutateAsync({ path: { id }, body: { payload } })),
  };
}
