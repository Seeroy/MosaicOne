"use client";

import { getMyRightsOptions, type MyRights } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

/** undefined until known; the api refuses on its own, this only decides what to draw */
export function useMyRights(): MyRights | undefined {
  return useQuery({ ...getMyRightsOptions(), staleTime: 30_000 }).data;
}
