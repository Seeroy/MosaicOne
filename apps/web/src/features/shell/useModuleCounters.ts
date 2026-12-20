"use client";

import { listModuleCountersOptions } from "@mosaic/api-client";
import { useQuery } from "@tanstack/react-query";

const REFRESH_MS = 60_000;

export interface ModuleCounters {
  of(slug: string): number;
  /** the number of a sub-section, by the name its manifest gives */
  section(slug: string, name: string | undefined): number;
  /** what "Today" shows: everything that waits, of every module */
  total: number;
}

export function useModuleCounters(): ModuleCounters {
  const { data } = useQuery({ ...listModuleCountersOptions(), refetchInterval: REFRESH_MS });
  const counters = data?.counters ?? [];
  return {
    of: (slug) => counters.find((item) => item.slug === slug)?.count ?? 0,
    section: (slug, name) =>
      name === undefined ? 0 : (counters.find((item) => item.slug === slug)?.sections[name] ?? 0),
    total: counters.reduce((sum, item) => sum + item.count, 0),
  };
}
