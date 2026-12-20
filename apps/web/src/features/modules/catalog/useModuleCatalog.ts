"use client";

import { getModuleCatalogOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

/** Only the administrator installs packages, so nobody else asks */
export const useModuleCatalog = (enabled: boolean) =>
  useQuery({ ...getModuleCatalogOptions(), enabled, staleTime: 5 * 60_000 });
