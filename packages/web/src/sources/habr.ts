import { parseFeed } from "../feeds.ts";
import type { DirectSource, Freshness } from "../types.ts";
import { getText, type SourceContext, withQuery } from "./shared.ts";

const BEST: Record<Freshness, string> = {
  day: "daily",
  week: "weekly",
  month: "monthly",
  year: "yearly",
};

const HUB = /^hub:([\w-]+)$/i;

/** empty query: best of the window; `hub:backend`: new in that hub; else Habr's search feed */
export function habrSource(context: SourceContext): DirectSource {
  return {
    id: "habr",
    async search(query, options, signal) {
      const text = query.trim();
      const hub = HUB.exec(text);
      let url: string;
      if (text === "") {
        url = withQuery(
          context.endpoints.habr,
          `/ru/rss/best/${BEST[options.freshness ?? "day"]}/`,
          {
            fl: "ru",
          },
        );
      } else if (hub) {
        url = withQuery(context.endpoints.habr, `/ru/rss/hubs/${hub[1]}/articles/`, { fl: "ru" });
      } else {
        url = withQuery(context.endpoints.habr, "/ru/rss/search/", {
          q: text,
          target_type: "posts",
          order_by: options.freshness ? "date" : "relevance",
        });
      }
      const xml = await getText(context, url, "application/rss+xml, application/xml", signal);
      return parseFeed(xml)
        .items.slice(0, options.limit)
        .map((item) => ({
          title: item.title,
          url: item.url,
          snippet: item.summary,
          source: "habr",
          ...(item.publishedAt && { publishedAt: item.publishedAt }),
        }));
    },
  };
}
