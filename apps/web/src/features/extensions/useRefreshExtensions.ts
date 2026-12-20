import { listExtensionsQueryKey } from "@mosaic/api-client";
import { useQueryClient } from "@tanstack/react-query";

export function useRefreshExtensions(): () => Promise<void> {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: listExtensionsQueryKey() });
}
