"use client";

import type { SearchResults } from "@mosaic/api-client";
import { useMemo } from "react";

export interface ModuleHit {
  id: string;
  title: string;
  provider: string;
  module: string;
  /** the screen of the record, when the module named one */
  path: string | undefined;
  /** the title of the provider that found it */
  from: string;
}

export function useModuleHits(groups: SearchResults["groups"]): ModuleHit[] {
  return useMemo(
    () =>
      groups.flatMap(({ module, provider, title, hits }) =>
        module === undefined
          ? []
          : hits.map((hit) => ({
              id: hit.id,
              title: hit.title,
              provider,
              module,
              path: hit.path,
              from: title,
            })),
      ),
    [groups],
  );
}
