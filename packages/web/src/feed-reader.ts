import { canonicalUrl } from "./canonical-url.ts";
import { clamp, recall } from "./cached.ts";
import { WebError } from "./errors.ts";
import { parseFeed } from "./feeds.ts";
import { decodeBody, expectOk, type HttpClient, parseHttpUrl } from "./http.ts";
import type { WebCache } from "./ports.ts";
import { MAX_BODY_BYTES, sinceMs } from "./sources/shared.ts";
import {
  BUILTIN_SOURCE_IDS,
  type CustomSource,
  type CustomSources,
  type DirectSource,
  type Feed,
  type FeedItem,
  FeedSchema,
} from "./types.ts";

const FEED_TTL_SECONDS = 10 * 60;
const MAX_FEED_ITEMS = 100;

export interface FeedReadOptions {
  /** ISO date: only items published after it */
  since?: string | undefined;
  limit?: number | undefined;
}

export interface FeedReaderDeps {
  http: HttpClient;
  cache: WebCache;
  builtin: ReadonlyMap<string, DirectSource>;
  customSources: CustomSources | undefined;
  now: () => Date;
}

export interface FeedReader {
  resolveSource(name: string): Promise<DirectSource>;
  feedRead(target: string, options?: FeedReadOptions, signal?: AbortSignal): Promise<Feed>;
}

const matchesQuery = (item: FeedItem, query: string): boolean => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const haystack = `${item.title} ${item.summary}`.toLowerCase();
  return words.every((word) => haystack.includes(word));
};

export function createFeedReader(deps: FeedReaderDeps): FeedReader {
  const { http, cache, builtin, now } = deps;

  async function readFeedUrl(url: string, signal?: AbortSignal): Promise<Feed> {
    const key = `web:feed:${canonicalUrl(url)}`;
    const cached = await recall(cache, key, FeedSchema);
    if (cached) return cached;
    const response = expectOk(
      await http.get(url, {
        accept: "application/rss+xml, application/atom+xml, application/xml, text/xml",
        maxBytes: MAX_BODY_BYTES,
        signal,
      }),
    );
    const feed = parseFeed(decodeBody(response.body, response.contentType));
    await cache.set(key, JSON.stringify(feed), FEED_TTL_SECONDS);
    return feed;
  }

  async function customList(): Promise<CustomSource[]> {
    return deps.customSources ? deps.customSources.list() : [];
  }

  function customAsSource(custom: CustomSource): DirectSource {
    return {
      id: custom.slug,
      async search(query, search, signal) {
        const feed = await readFeedUrl(custom.url, signal);
        const since = search.freshness ? sinceMs(search.freshness, now()) : undefined;
        return feed.items
          .filter((item) => matchesQuery(item, query))
          .filter(
            (item) =>
              since === undefined || (item.publishedAt && Date.parse(item.publishedAt) >= since),
          )
          .slice(0, search.limit)
          .map((item) => ({
            title: item.title,
            url: item.url,
            snippet: item.summary,
            source: custom.slug,
            ...(item.publishedAt && { publishedAt: item.publishedAt }),
          }));
      },
    };
  }

  async function resolveSource(name: string): Promise<DirectSource> {
    const key = name.trim().toLowerCase();
    const known = builtin.get(key);
    if (known) return known;
    const custom = (await customList()).find((entry) => entry.enabled && entry.slug === key);
    if (custom) return customAsSource(custom);
    const own = (await customList()).filter((entry) => entry.enabled).map((entry) => entry.slug);
    throw new WebError(
      "unknown_source",
      `Unknown source "${name}". Available: ${[...BUILTIN_SOURCE_IDS, ...own].join(", ")}`,
    );
  }

  return {
    resolveSource,
    async feedRead(target, feedOptions = {}, signal) {
      let url = target.trim();
      if (!/^https?:\/\//i.test(url)) {
        const custom = (await customList()).find(
          (entry) => entry.enabled && entry.slug === url.toLowerCase(),
        );
        if (!custom) {
          throw new WebError(
            "unknown_source",
            `"${target}" is neither a feed address nor the name of a feed`,
          );
        }
        url = custom.url;
      }
      parseHttpUrl(url);
      const feed = await readFeedUrl(url, signal);
      const since = feedOptions.since ? Date.parse(feedOptions.since) : Number.NaN;
      const items = feed.items
        .filter(
          (item) =>
            Number.isNaN(since) || (item.publishedAt && Date.parse(item.publishedAt) > since),
        )
        .slice(0, clamp(feedOptions.limit, 30, MAX_FEED_ITEMS));
      return { title: feed.title, items };
    },
  };
}
