"use client";

import {
  getModuleCatalogQueryKey,
  getUpdatesQueryKey,
  listModuleCommandsQueryKey,
  listModulePackagesQueryKey,
  listModuleRegistryQueryKey,
} from "@mosaic/api-client";
import { useQueryClient } from "@tanstack/react-query";

/** Any package change makes the list and the registry stale */
export function useRefreshModules(): () => Promise<void> {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: listModulePackagesQueryKey() }),
      queryClient.invalidateQueries({ queryKey: listModuleRegistryQueryKey() }),
      queryClient.invalidateQueries({ queryKey: listModuleCommandsQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getModuleCatalogQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getUpdatesQueryKey() }),
    ]);
  };
}
