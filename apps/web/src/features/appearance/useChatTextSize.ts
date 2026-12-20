"use client";

import { getChatTextOptions, getChatTextQueryKey, setChatTextMutation } from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { type ChatTextSize, DEFAULT_CHAT_TEXT } from "./chat-text.ts";

/** Applied at once, rolled back if saving fails */
export function useChatTextSize(): { size: ChatTextSize; choose: (size: ChatTextSize) => void } {
  const queryClient = useQueryClient();
  const queryKey = getChatTextQueryKey();
  const query = useQuery(getChatTextOptions());
  const save = useMutation({
    ...setChatTextMutation(),
    // saves run one at a time in click order, so the last choice wins
    scope: { id: "chat-text" },
    meta: QUIET_SUCCESS,
    onMutate: async ({ body }) => {
      await queryClient.cancelQueries({ queryKey });
      const before = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, body);
      return { before };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.before);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  return {
    size: query.data?.size ?? DEFAULT_CHAT_TEXT,
    choose: (size) => save.mutate({ body: { size } }),
  };
}
