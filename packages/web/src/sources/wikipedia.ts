import { z } from "zod";
import { plainText } from "../feeds.ts";
import type { DirectSource } from "../types.ts";
import { getJson, type SourceContext, withQuery } from "./shared.ts";

const ResponseSchema = z.object({
  query: z.object({
    search: z.array(
      z.object({ title: z.string(), snippet: z.string(), timestamp: z.string().optional() }),
    ),
  }),
});

const DEFAULT_LANG = "ru";

export function wikipediaSource(context: SourceContext): DirectSource {
  return {
    id: "wikipedia",
    async search(query, options, signal) {
      const lang = options.lang && /^[a-z]{2,3}$/.test(options.lang) ? options.lang : DEFAULT_LANG;
      const base = context.endpoints.wikipedia.replace("{lang}", lang);
      const data = await getJson(
        context,
        withQuery(base, "/w/api.php", {
          action: "query",
          list: "search",
          srsearch: query,
          srlimit: String(options.limit),
          format: "json",
          utf8: "1",
        }),
        ResponseSchema,
        signal,
      );
      return data.query.search.map((hit) => ({
        title: hit.title,
        url: `${new URL(base).origin}/wiki/${encodeURIComponent(hit.title.replaceAll(" ", "_"))}`,
        snippet: plainText(hit.snippet),
        source: "wikipedia",
        ...(hit.timestamp && { publishedAt: new Date(hit.timestamp).toISOString() }),
      }));
    },
  };
}
