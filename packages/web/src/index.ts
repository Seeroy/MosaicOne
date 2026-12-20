export { canonicalUrl, dedupeByUrl } from "./canonical-url.ts";
export { describeFailure, WebError, type WebFailure } from "./errors.ts";
export { parseFeed } from "./feeds.ts";
export { DEFAULT_USER_AGENT } from "./http.ts";
export {
  type DomainLimiter,
  type Fetcher,
  MemoryDomainLimiter,
  MemoryWebCache,
  type WebCache,
} from "./ports.ts";
export {
  createProviderSearch,
  DEEPSEEK_SEARCH_USD,
  type ProviderSearchBackend,
  type ProviderSearchStyle,
  type SearchBill,
} from "./provider-search.ts";
export { parseRobots, isAllowedBy } from "./robots.ts";
export type { FeedReadOptions } from "./feed-reader.ts";
export type { ChainStep, SearchInput, SearchOutcome } from "./search.ts";
export { createWebService, type WebService, type WebServiceOptions } from "./service.ts";
export { type SourceEndpoints } from "./sources/shared.ts";
export {
  BUILTIN_SOURCE_IDS,
  BUILTIN_SOURCES,
  type BuiltinSourceId,
  type CustomSource,
  type CustomSources,
  type Feed,
  type FeedItem,
  FRESHNESS,
  type Freshness,
  isBuiltinSource,
  type Page,
  type ProviderSearch,
  type SearchOptions,
  type SearchResult,
  SourceSlugSchema,
} from "./types.ts";
