import { canonicalUrl } from "./canonical-url.ts";
import { clamp, recall } from "./cached.ts";
import { WebError } from "./errors.ts";
import { decodeBody, expectOk, type HttpClient, type HttpResponse, parseHttpUrl } from "./http.ts";
import type { WebCache } from "./ports.ts";
import { cutToBudget, readArticle } from "./reader.ts";
import type { RobotsChecker } from "./robots.ts";
import { type Page, type StoredPage, StoredPageSchema } from "./types.ts";

const PAGE_TTL_SECONDS = 24 * 60 * 60;
const DEFAULT_PAGE_CHARS = 20_000;
const MAX_PAGE_CHARS = 60_000;
/** what is kept in the cache; a smaller budget is cut from it on the way out */
const STORED_PAGE_CHARS = 100_000;
const MAX_PAGE_BYTES = 2 * 1024 * 1024;

export interface PageFetcherDeps {
  http: HttpClient;
  cache: WebCache;
  robots: RobotsChecker;
  now: () => Date;
}

function finish(page: StoredPage, maxChars: number, cached: boolean): Page {
  const cut = cutToBudget(page.markdown, maxChars);
  return {
    url: page.url,
    title: page.title,
    ...(page.byline && { byline: page.byline }),
    markdown: cut.text,
    truncated: cut.truncated,
    fetchedAt: page.fetchedAt,
    cached,
  };
}

function toPage(response: HttpResponse, fetchedAt: string): StoredPage {
  const type = response.contentType.split(";")[0]?.trim().toLowerCase() ?? "";
  const text = decodeBody(response.body, response.contentType);
  if (type === "text/plain" || type === "text/markdown") {
    return { url: response.url, title: response.url, markdown: text.trim(), fetchedAt };
  }
  if (type !== "" && type !== "text/html" && type !== "application/xhtml+xml") {
    throw new WebError("unsupported_type", `Pages of type ${type} cannot be read yet`);
  }
  const article = readArticle(text, response.url);
  return {
    url: response.url,
    title: article.title,
    ...(article.byline && { byline: article.byline }),
    markdown: article.markdown,
    fetchedAt,
  };
}

export async function fetchPage(
  deps: PageFetcherDeps,
  rawUrl: string,
  options: { maxChars?: number } = {},
  signal?: AbortSignal,
): Promise<Page> {
  const url = parseHttpUrl(rawUrl);
  const maxChars = clamp(options.maxChars, DEFAULT_PAGE_CHARS, MAX_PAGE_CHARS);
  const key = `web:page:${canonicalUrl(url.href)}`;
  const stored = await recall(deps.cache, key, StoredPageSchema);
  if (stored) return finish(stored, maxChars, true);

  if (!(await deps.robots.allowed(url, signal))) {
    throw new WebError("robots", "The site's robots.txt does not allow reading this page");
  }
  const response = expectOk(
    await deps.http.get(url.href, {
      accept: "text/html, application/xhtml+xml, text/plain;q=0.8",
      maxBytes: MAX_PAGE_BYTES,
      truncate: true,
      signal,
    }),
  );
  const read = toPage(response, deps.now().toISOString());
  const page = { ...read, markdown: cutToBudget(read.markdown, STORED_PAGE_CHARS).text };
  await deps.cache.set(key, JSON.stringify(page), PAGE_TTL_SECONDS);
  return finish(page, maxChars, false);
}
