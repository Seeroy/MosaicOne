"use client";

import { getAiStatusOptions, getCaptureOptionsOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useConversations } from "@/features/chats/useConversations.ts";

/** Empty while a model would answer the message */
export function useCaptureMode(conversationId: string) {
  const status = useQuery(getAiStatusOptions());
  const options = useQuery(getCaptureOptionsOptions());
  const { conversations } = useConversations(false);
  const reason = status.data?.reason;
  // a chat with its own model works without the role
  const own = conversations.find((chat) => chat.id === conversationId)?.model != null;
  // over a spending limit the model still answers after consent
  const spent = reason === "limit_day" || reason === "limit_period";
  const silent = reason != null && !spent && !(reason === "not_configured" && own);
  return silent ? (options.data?.items ?? []) : [];
}
