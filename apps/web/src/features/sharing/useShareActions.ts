"use client";

import {
  acceptShareMutation,
  declineShareMutation,
  leaveShareMutation,
  listMutedShareSendersQueryKey,
  listSharesGivenQueryKey,
  listSharesReceivedQueryKey,
  muteShareSenderMutation,
  revokeShareMutation,
  setShareAssistantMutation,
  setShareLevelMutation,
  setShareNotifyOwnerMutation,
  unmuteShareSenderMutation,
} from "@mosaic/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";

/** every step of sharing, each of which draws both lists again; the steps word their own success */
export function useShareActions() {
  const t = useTranslations("sharing");
  const queryClient = useQueryClient();
  const refresh = async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: listSharesGivenQueryKey() }),
      queryClient.invalidateQueries({ queryKey: listSharesReceivedQueryKey() }),
      queryClient.invalidateQueries({ queryKey: listMutedShareSendersQueryKey() }),
      // a list that was opened or closed changes what the screens of the modules show
      queryClient.invalidateQueries({ queryKey: ["module"] }),
    ]);
  };
  const base = { onSuccess: refresh };
  return {
    accept: useMutation({ ...acceptShareMutation(), ...base, meta: { success: t("accepted") } }),
    decline: useMutation({ ...declineShareMutation(), ...base, meta: { success: t("declined") } }),
    leave: useMutation({ ...leaveShareMutation(), ...base, meta: { success: t("left") } }),
    revoke: useMutation({ ...revokeShareMutation(), ...base, meta: { success: t("revoked") } }),
    mute: useMutation({ ...muteShareSenderMutation(), ...base, meta: { success: t("mutedDone") } }),
    unmute: useMutation({
      ...unmuteShareSenderMutation(),
      ...base,
      meta: { success: t("unmutedDone") },
    }),
    // a switch shows its result at once
    assistant: useMutation({
      ...setShareAssistantMutation(),
      ...base,
      meta: { success: false },
    }),
    level: useMutation({ ...setShareLevelMutation(), ...base, meta: { success: false } }),
    notifyOwner: useMutation({
      ...setShareNotifyOwnerMutation(),
      ...base,
      meta: { success: false },
    }),
  };
}
