import { z } from "zod";
import type { DirectSource, SearchResult } from "../types.ts";
import { clip, getJson, type SourceContext, sinceSeconds, withQuery } from "./shared.ts";

const ResponseSchema = z.object({
  hits: z.array(
    z.object({
      objectID: z.string(),
      title: z.string().nullish(),
      url: z.string().nullish(),
      points: z.number().nullish(),
      num_comments: z.number().nullish(),
      created_at: z.string().nullish(),
    }),
  ),
});

/** Hacker News through the Algolia API; an empty query is the front page */
export function hnSource(context: SourceContext): DirectSource {
  return {
    id: "hn",
    async search(query, options, signal) {
      const text = query.trim();
      const params: Record<string, string> = { hitsPerPage: String(options.limit) };
      let route = "/api/v1/search";
      if (text === "") {
        params["tags"] = "front_page";
      } else {
        params["tags"] = "story";
        params["query"] = text;
        if (options.freshness) {
          // a window of time is read newest first
          route = "/api/v1/search_by_date";
          params["numericFilters"] =
            `created_at_i>${sinceSeconds(options.freshness, context.now())}`;
        }
      }
      const data = await getJson(
        context,
        withQuery(context.endpoints.hn, route, params),
        ResponseSchema,
        signal,
      );
      return data.hits.flatMap((hit): SearchResult[] => {
        if (!hit.title) return [];
        const discussion = `https://news.ycombinator.com/item?id=${hit.objectID}`;
        return [
          {
            title: hit.title,
            url: hit.url ?? discussion,
            snippet: clip(
              `${hit.points ?? 0} points, ${hit.num_comments ?? 0} comments, discussion: ${discussion}`,
            ),
            source: "hn",
            ...(hit.created_at && { publishedAt: new Date(hit.created_at).toISOString() }),
          },
        ];
      });
    },
  };
}
