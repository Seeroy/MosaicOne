"use client";

import {
  listAccountsQueryKey,
  listInvitesQueryKey,
  listRightsProfilesQueryKey,
} from "@mosaic/api-client";
import { useQueryClient } from "@tanstack/react-query";

export function useRefreshAccounts(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: listAccountsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: listInvitesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: listRightsProfilesQueryKey() }),
    ]);
  };
}
