"use client";

import { searchOptions, type SearchResults } from "@mosaic/api-client";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useDebounced } from "@/shared/hooks/useDebounced.ts";

const DEBOUNCE_MS = 200;
const MIN_LENGTH = 2;
const NOTHING: SearchResults["groups"] = [];

export function useHubSearch(query: string): SearchResults["groups"] {
  const typed = query.trim();
  const asked = useDebounced(typed, DEBOUNCE_MS);
  const results = useQuery({
    ...searchOptions({ query: { q: asked, limit: 5 } }),
    enabled: asked.length >= MIN_LENGTH && typed.length >= MIN_LENGTH,
    placeholderData: keepPreviousData,
  });
  if (typed.length < MIN_LENGTH) return NOTHING;
  return results.data?.groups ?? NOTHING;
}
