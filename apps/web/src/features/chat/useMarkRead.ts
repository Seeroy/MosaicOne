"use client";

import { markConversationReadMutation } from "@mosaic/api-client";
import { useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { useConversations } from "@/features/chats/useConversations.ts";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";

/** Only while the page is visible */
export function useMarkRead(conversationId: string): void {
  const { conversations, refresh } = useConversations();
  const unread = conversations.some((item) => item.id === conversationId && item.unread);
  const { mutate } = useMutation({
    ...markConversationReadMutation(),
    onSuccess: refresh,
    // nobody asked for it, so nobody is told
    meta: OWN_FEEDBACK,
  });
  useEffect(() => {
    if (!unread) return;
    const see = (): void => {
      if (document.visibilityState === "visible") mutate({ path: { id: conversationId } });
    };
    see();
    document.addEventListener("visibilitychange", see);
    return () => document.removeEventListener("visibilitychange", see);
  }, [unread, conversationId, mutate]);
}
