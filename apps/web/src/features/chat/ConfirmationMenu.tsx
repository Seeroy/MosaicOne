"use client";

import { listConversationsQueryKey, setConversationConfirmationMutation } from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useConversations } from "@/features/chats/useConversations.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { LevelMenu } from "./LevelMenu";

export function ConfirmationMenu({ conversationId }: { conversationId: string }) {
  const t = useTranslations("chat.confirmationLevel");
  const queryClient = useQueryClient();
  const live = useConversations(false);
  const archived = useConversations(true);
  const change = useMutation({
    ...setConversationConfirmationMutation(),
    meta: OWN_FEEDBACK,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: listConversationsQueryKey().slice(0, 1) }),
  });

  const chat = [...live.conversations, ...archived.conversations].find(
    (item) => item.id === conversationId,
  );
  // a clean chat has nothing it could write
  if (!chat || chat.mode === "clean") return null;

  return (
    <>
      <span data-tour="confirmation" className="inline-flex">
        <LevelMenu
          level={chat.confirmation}
          title={t("title")}
          onChange={(level) => change.mutate({ path: { id: conversationId }, body: { level } })}
        />
      </span>
      {change.error && <ProblemNotice problem={toProblem(change.error)} className="basis-full" />}
    </>
  );
}
