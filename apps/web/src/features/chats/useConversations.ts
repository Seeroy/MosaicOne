"use client";

import {
  createConversationMutation,
  listConversationsOptions,
  listConversationsQueryKey,
  updateConversationMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";

export function useConversations(archived = false) {
  const queryClient = useQueryClient();
  const query = useQuery(
    listConversationsOptions({ query: { archived: archived ? "true" : "false" } }),
  );
  const invalidate = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: listConversationsQueryKey().slice(0, 1) });
  // the screens that change a chat explain a refusal beside the control
  const options = { onSuccess: invalidate, meta: OWN_FEEDBACK };
  const create = useMutation({ ...createConversationMutation(), ...options });
  const update = useMutation({ ...updateConversationMutation(), ...options });
  return {
    conversations: query.data?.conversations ?? [],
    loading: query.isPending,
    create,
    update,
    refresh: invalidate,
  };
}
