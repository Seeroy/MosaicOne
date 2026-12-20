import type { z } from "zod";
import { WebError } from "../errors.ts";
import { decodeBody, expectOk, type HttpClient } from "../http.ts";
import type { Freshness } from "../types.ts";

export const MAX_BODY_BYTES = 2 * 1024 * 1024;

/** Base addresses of the direct sources; tests point them at a local fake */
export interface SourceEndpoints {
  hn: string;
  /** `{lang}` is replaced with the edition, `ru` or `en` */
  wikipedia: string;
  arxiv: string;
  github: string;
  reddit: string;
  habr: string;
}

export const DEFAULT_ENDPOINTS: SourceEndpoints = {
  hn: "https://hn.algolia.com",
  wikipedia: "https://{lang}.wikipedia.org",
  arxiv: "https://export.arxiv.org",
  github: "https://api.github.com",
  reddit: "https://www.reddit.com",
  habr: "https://habr.com",
};

export interface SourceContext {
  http: HttpClient;
  endpoints: SourceEndpoints;
  now: () => Date;
}

export async function getJson<Schema extends z.ZodType>(
  context: SourceContext,
  url: string,
  schema: Schema,
  signal: AbortSignal | undefined,
  headers: Record<string, string> = {},
): Promise<z.output<Schema>> {
  const response = expectOk(
    await context.http.get(url, {
      accept: "application/json",
      maxBytes: MAX_BODY_BYTES,
      headers,
      signal,
    }),
  );
  let json: unknown;
  try {
    json = JSON.parse(decodeBody(response.body, response.contentType));
  } catch {
    throw new WebError("bad_feed", "The source answered with something that is not JSON");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new WebError("bad_feed", "The source answered in an unexpected shape");
  return parsed.data;
}

export async function getText(
  context: SourceContext,
  url: string,
  accept: string,
  signal: AbortSignal | undefined,
): Promise<string> {
  const response = expectOk(
    await context.http.get(url, { accept, maxBytes: MAX_BODY_BYTES, signal }),
  );
  return decodeBody(response.body, response.contentType);
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS: Record<Freshness, number> = { day: 1, week: 7, month: 30, year: 365 };

/** The start of the freshness window in epoch milliseconds */
export const sinceMs = (freshness: Freshness, now: Date): number =>
  now.getTime() - WINDOW_DAYS[freshness] * DAY_MS;

export const sinceSeconds = (freshness: Freshness, now: Date): number =>
  Math.floor(sinceMs(freshness, now) / 1000);

export const clip = (text: string, limit = 300): string =>
  text.length > limit ? `${text.slice(0, limit - 3).trimEnd()}...` : text;

export const withQuery = (base: string, path: string, params: Record<string, string>): string => {
  const url = new URL(path, base);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.href;
};
