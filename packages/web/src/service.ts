import { createFeedReader, type FeedReadOptions } from "./feed-reader.ts";
import { createHttpClient, DEFAULT_USER_AGENT, type HttpClient } from "./http.ts";
import { fetchPage } from "./page.ts";
import {
  type DomainLimiter,
  type Fetcher,
  MemoryDomainLimiter,
  MemoryWebCache,
  type WebCache,
} from "./ports.ts";
import { createRobotsChecker } from "./robots.ts";
import {
  type ChainStep,
  search,
  type SearchDeps,
  type SearchInput,
  type SearchOutcome,
  sourceSearch,
} from "./search.ts";
import { type SearxngOptions, searxngProvider } from "./searxng.ts";
import { arxivSource } from "./sources/arxiv.ts";
import { githubSource } from "./sources/github.ts";
import { habrSource } from "./sources/habr.ts";
import { hnSource } from "./sources/hn.ts";
import { redditSource } from "./sources/reddit.ts";
import { DEFAULT_ENDPOINTS, type SourceContext, type SourceEndpoints } from "./sources/shared.ts";
import { wikipediaSource } from "./sources/wikipedia.ts";
import type { CustomSources, DirectSource, Feed, Page, ProviderSearch } from "./types.ts";

const ROBOTS_TOKEN = "MosaicOne";

export interface WebService {
  search(input: SearchInput, signal?: AbortSignal): Promise<SearchOutcome>;
  sourceSearch(
    source: string,
    query: string,
    options?: Omit<SearchInput, "query" | "sources">,
    signal?: AbortSignal,
  ): Promise<SearchOutcome>;
  feedRead(target: string, options?: FeedReadOptions, signal?: AbortSignal): Promise<Feed>;
  fetchPage(url: string, options?: { maxChars?: number }, signal?: AbortSignal): Promise<Page>;
}

export interface WebServiceOptions {
  /** `guardedFetch` of the core: every outgoing request of the layer goes through it */
  fetch: Fetcher;
  cache?: WebCache;
  limiter?: DomainLimiter;
  /** the owner's feeds; without it only the built-in sources exist */
  customSources?: CustomSources;
  searxng?: SearxngOptions | undefined;
  providerSearch?: ProviderSearch | undefined;
  order?: readonly ChainStep[];
  endpoints?: Partial<SourceEndpoints>;
  userAgent?: string;
  timeoutMs?: number;
  now?: () => Date;
}

const builtinSources = (context: SourceContext): Map<string, DirectSource> =>
  new Map(
    [
      hnSource(context),
      wikipediaSource(context),
      arxivSource(context),
      githubSource(context),
      redditSource(context),
      habrSource(context),
    ].map((source) => [source.id, source]),
  );

export function createWebService(options: WebServiceOptions): WebService {
  const now = options.now ?? ((): Date => new Date());
  const cache = options.cache ?? new MemoryWebCache();
  const http: HttpClient = createHttpClient({
    fetch: options.fetch,
    limiter: options.limiter ?? new MemoryDomainLimiter(1000),
    userAgent: options.userAgent ?? DEFAULT_USER_AGENT,
    ...(options.timeoutMs !== undefined && { timeoutMs: options.timeoutMs }),
  });
  const robots = createRobotsChecker({ http, cache, agent: ROBOTS_TOKEN });
  const context: SourceContext = {
    http,
    endpoints: { ...DEFAULT_ENDPOINTS, ...options.endpoints },
    now,
  };
  const builtin = builtinSources(context);
  const feeds = createFeedReader({
    http,
    cache,
    builtin,
    customSources: options.customSources,
    now,
  });
  const searching: SearchDeps = {
    cache,
    builtin,
    resolveSource: (name) => feeds.resolveSource(name),
    searxng: options.searxng ? searxngProvider(options.searxng) : undefined,
    providerSearch: options.providerSearch,
    order: options.order ?? ["searxng", "sources", "provider"],
  };

  return {
    search: (input, signal) => search(searching, input, signal),
    sourceSearch: (source, query, input, signal) =>
      sourceSearch(searching, source, query, input, signal),
    feedRead: (target, feedOptions, signal) => feeds.feedRead(target, feedOptions, signal),
    fetchPage: (url, pageOptions, signal) =>
      fetchPage({ http, cache, robots, now }, url, pageOptions, signal),
  };
}
