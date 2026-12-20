"use client";

import { type AvailableUpdates, getUpdatesOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";

const HALF_HOUR_MS = 30 * 60_000;
const NONE: AvailableUpdates = { hub: null, modules: 0 };

/** Newer versions of the hub and its modules; only the administrator can install them, so nobody else asks */
export function useUpdates(): AvailableUpdates {
  const { data } = useQuery({
    ...getUpdatesOptions(),
    enabled: useIsAdministrator() === true,
    staleTime: HALF_HOUR_MS,
    refetchInterval: HALF_HOUR_MS,
    retry: 1,
  });
  return data ?? NONE;
}
