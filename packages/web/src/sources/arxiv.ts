import { WebError } from "../errors.ts";
import { parseFeed } from "../feeds.ts";
import type { DirectSource } from "../types.ts";
import { getText, type SourceContext, withQuery } from "./shared.ts";

/** arXiv's Atom API; with a freshness window the newest submissions come first */
export function arxivSource(context: SourceContext): DirectSource {
  return {
    id: "arxiv",
    async search(query, options, signal) {
      if (query.trim() === "") throw new WebError("invalid_url", "arXiv needs a search query");
      const xml = await getText(
        context,
        withQuery(context.endpoints.arxiv, "/api/query", {
          search_query: `all:${query}`,
          max_results: String(options.limit),
          sortBy: options.freshness ? "submittedDate" : "relevance",
          sortOrder: "descending",
        }),
        "application/atom+xml",
        signal,
      );
      return parseFeed(xml).items.map((item) => ({
        title: item.title,
        url: item.url,
        snippet: item.summary,
        source: "arxiv",
        ...(item.publishedAt && { publishedAt: item.publishedAt }),
      }));
    },
  };
}
