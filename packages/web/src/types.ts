import { z } from "zod";

/** The built-in keyless sources (ADR-0014); the owner's own feeds are named by a slug instead */
export const BUILTIN_SOURCES = [
  { id: "hn", label: "Hacker News" },
  { id: "wikipedia", label: "Wikipedia" },
  { id: "arxiv", label: "arXiv" },
  { id: "github", label: "GitHub" },
  { id: "reddit", label: "Reddit" },
  { id: "habr", label: "Habr" },
] as const;

export type BuiltinSourceId = (typeof BUILTIN_SOURCES)[number]["id"];

export const BUILTIN_SOURCE_IDS: readonly BuiltinSourceId[] = BUILTIN_SOURCES.map(({ id }) => id);

export const isBuiltinSource = (value: string): value is BuiltinSourceId =>
  BUILTIN_SOURCE_IDS.some((id) => id === value);

/** What the agent calls a feed of the owner: it must not shadow a built-in source */
export const SourceSlugSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "lowercase letters, digits and dashes, up to 40 characters")
  .refine((slug) => !isBuiltinSource(slug), "this name is taken by a built-in source");

export const FRESHNESS = ["day", "week", "month", "year"] as const;
export type Freshness = (typeof FRESHNESS)[number];

/** One normalised hit, whichever source it came from */
export const SearchResultSchema = z.object({
  title: z.string(),
  url: z.string(),
  snippet: z.string(),
  /** `searxng`, a built-in source id, a slug of the owner's feed or `provider` */
  source: z.string(),
  publishedAt: z.string().optional(),
});
export type SearchResult = z.output<typeof SearchResultSchema>;

export interface SearchOptions {
  freshness?: Freshness | undefined;
  /** two-letter language of the query and, for Wikipedia, of the edition */
  lang?: string | undefined;
  limit: number;
}

/** A way to find things for a query; the chain asks them in order */
export interface SearchProvider {
  id: string;
  search(query: string, options: SearchOptions, signal?: AbortSignal): Promise<SearchResult[]>;
}

/** A source that can be read as a whole: the top of the day, a repository's releases, a feed */
export interface DirectSource {
  id: string;
  search(query: string, options: SearchOptions, signal?: AbortSignal): Promise<SearchResult[]>;
}

/** The owner's own feed (`web_source` row) */
export interface CustomSource {
  slug: string;
  title: string;
  url: string;
  enabled: boolean;
}

export interface CustomSources {
  list(): Promise<CustomSource[]>;
}

/** the last resort, may cost money */
export interface ProviderSearch {
  search(query: string, options: SearchOptions, signal?: AbortSignal): Promise<SearchResult[]>;
}

const FeedItemSchema = z.object({
  title: z.string(),
  url: z.string(),
  summary: z.string(),
  publishedAt: z.string().optional(),
});
export type FeedItem = z.output<typeof FeedItemSchema>;

export const FeedSchema = z.object({ title: z.string(), items: z.array(FeedItemSchema) });
export type Feed = z.output<typeof FeedSchema>;

export const StoredPageSchema = z.object({
  url: z.string(),
  title: z.string(),
  byline: z.string().optional(),
  markdown: z.string(),
  fetchedAt: z.string(),
});
export type StoredPage = z.output<typeof StoredPageSchema>;

export interface Page extends StoredPage {
  /** the text was cut to the size budget */
  truncated: boolean;
  cached: boolean;
}
