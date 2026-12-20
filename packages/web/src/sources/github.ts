import { z } from "zod";
import type { DirectSource, SearchResult } from "../types.ts";
import { clip, getJson, type SourceContext, sinceSeconds, withQuery } from "./shared.ts";

const RepositoriesSchema = z.object({
  items: z.array(
    z.object({
      full_name: z.string(),
      html_url: z.string(),
      description: z.string().nullish(),
      stargazers_count: z.number().nullish(),
      language: z.string().nullish(),
      pushed_at: z.string().nullish(),
    }),
  ),
});

const ReleasesSchema = z.array(
  z.object({
    name: z.string().nullish(),
    tag_name: z.string(),
    html_url: z.string(),
    body: z.string().nullish(),
    published_at: z.string().nullish(),
    prerelease: z.boolean().optional(),
  }),
);

const REPOSITORY = /^[\w.-]+\/[\w.-]+$/;
const HEADERS = { "X-GitHub-Api-Version": "2022-11-28", Accept: "application/vnd.github+json" };

/** no key, so the anonymous rate limit; `owner/repo` lists releases, other queries find repositories */
export function githubSource(context: SourceContext): DirectSource {
  return {
    id: "github",
    async search(query, options, signal) {
      const text = query.trim();
      if (REPOSITORY.test(text)) {
        const releases = await getJson(
          context,
          withQuery(context.endpoints.github, `/repos/${text}/releases`, {
            per_page: String(options.limit),
          }),
          ReleasesSchema,
          signal,
          HEADERS,
        );
        return releases.map((release): SearchResult => ({
          title: `${text} ${release.name || release.tag_name}`,
          url: release.html_url,
          snippet: clip((release.body ?? "").replace(/\s+/g, " ").trim()),
          source: "github",
          ...(release.published_at && {
            publishedAt: new Date(release.published_at).toISOString(),
          }),
        }));
      }
      const window = options.freshness
        ? ` pushed:>${new Date(sinceSeconds(options.freshness, context.now()) * 1000).toISOString().slice(0, 10)}`
        : "";
      const data = await getJson(
        context,
        withQuery(context.endpoints.github, "/search/repositories", {
          q: `${text}${window}`,
          per_page: String(options.limit),
        }),
        RepositoriesSchema,
        signal,
        HEADERS,
      );
      return data.items.map((repo): SearchResult => ({
        title: repo.full_name,
        url: repo.html_url,
        snippet: clip(
          `${repo.description ?? ""} (${repo.stargazers_count ?? 0} stars${repo.language ? `, ${repo.language}` : ""})`.trim(),
        ),
        source: "github",
        ...(repo.pushed_at && { publishedAt: new Date(repo.pushed_at).toISOString() }),
      }));
    },
  };
}
