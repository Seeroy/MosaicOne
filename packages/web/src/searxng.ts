import { z } from "zod";
import { WebError } from "./errors.ts";
import { clip, withQuery } from "./sources/shared.ts";
import type { SearchProvider } from "./types.ts";

const ResponseSchema = z.object({
  results: z.array(
    z.object({
      title: z.string().nullish(),
      url: z.string(),
      content: z.string().nullish(),
      publishedDate: z.string().nullish(),
    }),
  ),
});

export interface SearxngOptions {
  /** the container on the internal network of compose, e.g. http://searxng:8080 */
  baseUrl: string;
  /** not `guardedFetch`: the address is the operator's own internal service, which the guard would refuse as private */
  fetch?: (input: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
}

/** SearXNG's JSON API; the container talks to the search engines, the hub never does */
export function searxngProvider(options: SearxngOptions): SearchProvider {
  const send = options.fetch ?? fetch;
  return {
    id: "searxng",
    async search(query, search, signal) {
      const params: Record<string, string> = {
        q: query,
        format: "json",
        categories: search.freshness ? "news,general" : "general",
      };
      if (search.freshness) params["time_range"] = search.freshness;
      if (search.lang) params["language"] = search.lang;
      const timeout = AbortSignal.timeout(options.timeoutMs ?? 3000);
      let response: Response;
      try {
        response = await send(withQuery(options.baseUrl, "/search", params), {
          redirect: "error",
          headers: { Accept: "application/json" },
          signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
      } catch {
        throw new WebError("network", "SearXNG is not reachable");
      }
      if (!response.ok) {
        throw new WebError("http_status", `SearXNG answered with status ${response.status}`);
      }
      const parsed = ResponseSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new WebError("bad_feed", "SearXNG did not return JSON results");
      return parsed.data.results.slice(0, search.limit).map((hit) => {
        const published = hit.publishedDate ? Date.parse(hit.publishedDate) : Number.NaN;
        return {
          title: hit.title?.trim() || hit.url,
          url: hit.url,
          snippet: clip((hit.content ?? "").replace(/\s+/g, " ").trim()),
          source: "searxng",
          ...(!Number.isNaN(published) && { publishedAt: new Date(published).toISOString() }),
        };
      });
    },
  };
}
