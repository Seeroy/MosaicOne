"use client";

import {
  type ModuleDraft,
  runModuleActionMutation,
  schemas,
  undoModuleDraft,
} from "@mosaic/api-client";
import type { Action } from "@mosaic/renderer";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toastError } from "@/shared/toast/toast-error";
import { useToast } from "@/shared/toast/useToast";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { isAppPath } from "@/shared/navigation/app-path";

/** Each calls a tool of the module the item came from, under the same write policy */
export function useCoreViewButtons() {
  const t = useTranslations("moduleHost");
  const chat = useTranslations("chat");
  const router = useRouter();
  const toast = useToast();
  const offerUndo = useUndoToast();
  const queryClient = useQueryClient();
  const run = useMutation({ ...runModuleActionMutation(), meta: OWN_FEEDBACK });
  const [asked, setAsked] = useState<ModuleDraft | null>(null);

  const navigate = (to: string): void => {
    if (isAppPath(to)) router.push(to);
  };

  const press = async (action: Action): Promise<void> => {
    if ("navigate" in action) {
      navigate(action.navigate);
      return;
    }
    if (!("tool" in action)) {
      toast.show(chat("viewActionUnavailable"));
      return;
    }
    try {
      const answer = await run.mutateAsync({
        body: schemas.zModuleAction.parse({
          module: action.tool.split(".")[0],
          tool: action.tool,
          input: action.input,
        }),
      });
      const draft = answer.draft;
      if (answer.outcome === "confirm") {
        setAsked(draft ?? null);
        return;
      }
      if (draft)
        offerUndo(t("done"), () => undoModuleDraft({ path: { id: draft.id }, throwOnError: true }));
      await queryClient.invalidateQueries();
    } catch (error: unknown) {
      toastError(error);
    }
  };

  return { press, navigate, asked, settle: () => setAsked(null) };
}
