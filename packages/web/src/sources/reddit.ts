import { z } from "zod";
import type { DirectSource, Freshness, SearchResult } from "../types.ts";
import { clip, getJson, type SourceContext, withQuery } from "./shared.ts";

const ListingSchema = z.object({
  data: z.object({
    children: z.array(
      z.object({
        data: z.object({
          title: z.string(),
          permalink: z.string(),
          selftext: z.string().nullish(),
          score: z.number().nullish(),
          num_comments: z.number().nullish(),
          subreddit: z.string().nullish(),
          created_utc: z.number().nullish(),
        }),
      }),
    ),
  }),
});

const SUBREDDIT = /^\/?r\/([A-Za-z0-9_]{2,21})(?:\s+(.*))?$/;
const PERIOD: Record<Freshness, string> = {
  day: "day",
  week: "week",
  month: "month",
  year: "year",
};

/** Reddit's JSON listings; `r/name` is the top of a subreddit, `r/name words` searches inside it */
export function redditSource(context: SourceContext): DirectSource {
  return {
    id: "reddit",
    async search(query, options, signal) {
      const text = query.trim();
      const period = PERIOD[options.freshness ?? "week"];
      const limit = String(options.limit);
      const subreddit = SUBREDDIT.exec(text);
      let url: string;
      if (subreddit) {
        const [, name = "", words = ""] = subreddit;
        url =
          words.trim() === ""
            ? withQuery(context.endpoints.reddit, `/r/${name}/top.json`, { t: period, limit })
            : withQuery(context.endpoints.reddit, `/r/${name}/search.json`, {
                q: words.trim(),
                restrict_sr: "1",
                t: period,
                limit,
              });
      } else {
        url = withQuery(context.endpoints.reddit, "/search.json", {
          q: text,
          sort: options.freshness ? "new" : "relevance",
          t: period,
          limit,
        });
      }
      const data = await getJson(context, url, ListingSchema, signal);
      const origin = new URL(context.endpoints.reddit).origin;
      return data.data.children.map(({ data: post }): SearchResult => ({
        title: post.title,
        url: `${origin}${post.permalink}`,
        snippet: clip(
          [
            `${post.score ?? 0} points, ${post.num_comments ?? 0} comments`,
            post.selftext?.replace(/\s+/g, " ").trim(),
          ]
            .filter(Boolean)
            .join(": "),
        ),
        source: "reddit",
        ...(post.created_utc && { publishedAt: new Date(post.created_utc * 1000).toISOString() }),
      }));
    },
  };
}
