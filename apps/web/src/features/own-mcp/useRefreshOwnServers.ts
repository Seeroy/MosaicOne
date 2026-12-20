"use client";

import { listOwnMcpServersQueryKey } from "@mosaic/api-client";
import { useQueryClient } from "@tanstack/react-query";

export function useRefreshOwnServers(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: listOwnMcpServersQueryKey() });
}
