"use client";

import {
  type ConversationListItem,
  type ProblemDetails,
  updateConversation,
  updateConversationMutation,
} from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { useUndoToast } from "@/shared/toast/useUndoToast";

type Chat = Pick<ConversationListItem, "id" | "mode" | "project">;

/** Undo also restores the chat mode */
export function useMoveChat(): {
  move: (chat: Chat, projectId: string | null) => void;
  error: ProblemDetails | null;
} {
  const t = useTranslations("projects");
  const queryClient = useQueryClient();
  const offerUndo = useUndoToast();
  const update = useMutation({ ...updateConversationMutation(), meta: OWN_FEEDBACK });

  const move = (chat: Chat, projectId: string | null): void => {
    const from = chat.project?.id ?? null;
    if (from === projectId) return;
    const path = { id: chat.id };
    // not `mutate`, the menu unmounts before the response
    const run = async (): Promise<void> => {
      await update.mutateAsync({ path, body: { projectId } });
      offerUndo(projectId === null ? t("movedOut") : t("movedIn"), () =>
        updateConversation({
          path,
          body: { projectId: from, ...(from === null && { mode: chat.mode }) },
          throwOnError: true,
        }),
      );
      // both the lists and project pages show the chat
      await queryClient.invalidateQueries();
    };
    run().catch(() => undefined);
  };

  return { move, error: update.error };
}
