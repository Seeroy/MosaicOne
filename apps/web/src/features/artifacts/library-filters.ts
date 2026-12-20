import type { ListArtifactsData } from "@mosaic/api-client";
import { ANY_PERIOD, type PeriodChoice, periodBounds } from "./artifact-period.ts";
import type { ArtifactKind, ArtifactSource } from "./artifact-meta.ts";
import { PAGE_SIZE } from "./useArtifacts.ts";

export interface LibraryFilters {
  search: string;
  kind: ArtifactKind | null;
  source: ArtifactSource | null;
  period: PeriodChoice;
  moduleId: string | null;
  chatId: string | null;
  tag: string | null;
  pinnedOnly: boolean;
}

export const NO_FILTERS: LibraryFilters = {
  search: "",
  kind: null,
  source: null,
  period: ANY_PERIOD,
  moduleId: null,
  chatId: null,
  tag: null,
  pinnedOnly: false,
};

/** `q` is the search text after the typing pause */
export const isFiltered = (filters: LibraryFilters, q: string): boolean =>
  q !== "" ||
  filters.kind !== null ||
  filters.source !== null ||
  filters.tag !== null ||
  filters.period.kind !== "any" ||
  filters.moduleId !== null ||
  filters.chatId !== null ||
  filters.pinnedOnly;

export const listQuery = (
  filters: LibraryFilters,
  q: string,
  trashed: boolean,
  page: number,
): NonNullable<ListArtifactsData["query"]> => ({
  trashed: trashed ? "true" : "false",
  ...(q !== "" && { q }),
  ...(filters.kind && { kind: filters.kind }),
  ...(filters.source && { source: filters.source }),
  ...(filters.tag && { tag: filters.tag }),
  ...periodBounds(filters.period),
  ...(filters.moduleId && { moduleId: filters.moduleId }),
  ...(filters.chatId && { conversationId: filters.chatId }),
  ...(filters.pinnedOnly && { pinned: "true" }),
  limit: PAGE_SIZE,
  offset: page * PAGE_SIZE,
});
