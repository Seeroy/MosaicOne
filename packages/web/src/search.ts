import { RequestContext } from "@mosaic/core";
import { z } from "zod";
import { dedupeByUrl } from "./canonical-url.ts";
import { clamp, digest, recall } from "./cached.ts";
import { describeFailure, WebError } from "./errors.ts";
import type { WebCache } from "./ports.ts";
import {
  type DirectSource,
  type Freshness,
  type ProviderSearch,
  type SearchOptions,
  type SearchProvider,
  type SearchResult,
  SearchResultSchema,
} from "./types.ts";

const SEARCH_TTL_SECONDS = 30 * 60;
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 20;
const PROVIDER_SOURCE = "provider";

export type ChainStep = "searxng" | "sources" | "provider";

export interface SearchInput {
  query: string;
  /** built-in source ids or slugs of the owner's feeds; set, the chain is skipped and only these are asked */
  sources?: readonly string[] | undefined;
  freshness?: Freshness | undefined;
  lang?: string | undefined;
  limit?: number | undefined;
}

const OutcomeSchema = z.object({
  results: z.array(SearchResultSchema),
  /** who answered: `searxng`, `sources`, `provider`, a source id or `none` */
  via: z.string(),
  /** the steps that failed on the way, for the owner's diagnostics; never the raw response */
  errors: z.array(z.object({ provider: z.string(), message: z.string() })),
});

type Found = z.output<typeof OutcomeSchema>;

export interface SearchOutcome extends Found {
  cached: boolean;
}

export interface SearchDeps {
  cache: WebCache;
  builtin: ReadonlyMap<string, DirectSource>;
  resolveSource(name: string): Promise<DirectSource>;
  searxng: SearchProvider | undefined;
  providerSearch: ProviderSearch | undefined;
  order: readonly ChainStep[];
}

const providerSource = (provider: ProviderSearch): DirectSource => ({
  id: PROVIDER_SOURCE,
  search: (query, options, signal) => provider.search(query, options, signal),
});

/** One result from each source in turn, so one chatty source does not push out the rest */
function interleave(lists: SearchResult[][], limit: number): SearchResult[] {
  const merged: SearchResult[] = [];
  const longest = Math.max(0, ...lists.map((list) => list.length));
  for (let index = 0; index < longest; index += 1) {
    for (const list of lists) {
      const item = list[index];
      if (item) merged.push(item);
    }
  }
  return dedupeByUrl(merged).slice(0, limit);
}

/** all sources in parallel; one that fails is reported and does not spoil the others */
async function askSources(
  sources: readonly DirectSource[],
  query: string,
  wanted: SearchOptions,
  signal?: AbortSignal,
): Promise<{ lists: SearchResult[][]; errors: Found["errors"] }> {
  const settled = await Promise.allSettled(
    sources.map((source) => source.search(query, wanted, signal)),
  );
  const lists: SearchResult[][] = [];
  const errors: Found["errors"] = [];
  settled.forEach((outcome, index) => {
    if (outcome.status === "fulfilled") lists.push(outcome.value);
    else
      errors.push({
        provider: sources[index]?.id ?? "unknown",
        message: describeFailure(outcome.reason),
      });
  });
  // an aborted call is the caller's decision, not a failure to report
  if (signal?.aborted) throw signal.reason;
  return { lists, errors };
}

async function cachedOutcome(
  cache: WebCache,
  key: string,
  compute: () => Promise<Found>,
): Promise<SearchOutcome> {
  const hit = await recall(cache, key, OutcomeSchema);
  if (hit) return { ...hit, cached: true };
  const outcome = await compute();
  // only a useful answer is kept: a failed search must be tried again
  if (outcome.results.length > 0) {
    await cache.set(key, JSON.stringify(outcome), SEARCH_TTL_SECONDS);
  }
  return { ...outcome, cached: false };
}

/** feeds and the search of a provider are a user's own, so no answer is shared between accounts */
const owner = (): string => RequestContext.current()?.userId ?? "";

async function askRequested(
  deps: SearchDeps,
  requested: readonly string[],
  query: string,
  wanted: SearchOptions,
  signal?: AbortSignal,
): Promise<Found> {
  const resolved = await Promise.allSettled(
    requested.map((name) =>
      // the owner may ask for the provider's search by name, past the whole chain
      name === PROVIDER_SOURCE && deps.providerSearch
        ? Promise.resolve(providerSource(deps.providerSearch))
        : deps.resolveSource(name),
    ),
  );
  const sources: DirectSource[] = [];
  const errors: Found["errors"] = [];
  resolved.forEach((outcome, index) => {
    if (outcome.status === "fulfilled") sources.push(outcome.value);
    else
      errors.push({
        provider: requested[index] ?? "unknown",
        message: describeFailure(outcome.reason),
      });
  });
  const asked = await askSources(sources, query, wanted, signal);
  return {
    results: interleave(asked.lists, wanted.limit),
    via: "sources",
    errors: [...errors, ...asked.errors],
  };
}

/** One step of the chain; a failure goes into `errors` and yields nothing */
async function askStep(
  deps: SearchDeps,
  step: ChainStep,
  query: string,
  wanted: SearchOptions,
  errors: Found["errors"],
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  if (step === "sources") {
    // each source gives a few, the merge is cut to the limit
    const perSource = { ...wanted, limit: Math.max(2, Math.ceil(wanted.limit / 3)) };
    const asked = await askSources([...deps.builtin.values()], query, perSource, signal);
    errors.push(...asked.errors);
    return interleave(asked.lists, wanted.limit);
  }
  const provider = step === "searxng" ? deps.searxng : deps.providerSearch;
  if (!provider) return [];
  try {
    const results = dedupeByUrl(await provider.search(query, wanted, signal));
    return step === "provider" ? results.slice(0, wanted.limit) : results;
  } catch (error: unknown) {
    if (signal?.aborted) throw error;
    errors.push({ provider: step, message: describeFailure(error) });
    return [];
  }
}

async function askChain(
  deps: SearchDeps,
  query: string,
  wanted: SearchOptions,
  signal?: AbortSignal,
): Promise<Found> {
  const errors: Found["errors"] = [];
  for (const step of deps.order) {
    const results = await askStep(deps, step, query, wanted, errors, signal);
    if (results.length > 0) return { results, via: step, errors };
  }
  return { results: [], via: "none", errors };
}

export function search(
  deps: SearchDeps,
  input: SearchInput,
  signal?: AbortSignal,
): Promise<SearchOutcome> {
  const limit = clamp(input.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const options: SearchOptions = { limit, freshness: input.freshness, lang: input.lang };
  const query = input.query.trim();
  const requested = input.sources && input.sources.length > 0 ? input.sources : undefined;
  const key = `web:search:${digest([owner(), query, requested?.toSorted(), input.freshness, input.lang, limit])}`;
  return cachedOutcome(deps.cache, key, () =>
    requested
      ? askRequested(deps, requested, query, options, signal)
      : askChain(deps, query, options, signal),
  );
}

export async function sourceSearch(
  deps: SearchDeps,
  source: string,
  query: string,
  input: Omit<SearchInput, "query" | "sources"> = {},
  signal?: AbortSignal,
): Promise<SearchOutcome> {
  const limit = clamp(input.limit, DEFAULT_LIMIT, MAX_LIMIT);
  const direct = await deps.resolveSource(source);
  const key = `web:source:${digest([owner(), direct.id, query.trim(), input.freshness, input.lang, limit])}`;
  return cachedOutcome(deps.cache, key, async () => {
    const asked = await askSources(
      [direct],
      query.trim(),
      { limit, freshness: input.freshness, lang: input.lang },
      signal,
    );
    // a single source that fails is an error to the caller, there is nobody else to ask
    const [failure] = asked.errors;
    if (failure && asked.lists.length === 0) throw new WebError("network", failure.message);
    return {
      results: dedupeByUrl(asked.lists.flat()).slice(0, limit),
      via: direct.id,
      errors: [],
    };
  });
}
