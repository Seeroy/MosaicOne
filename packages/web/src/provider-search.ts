import { z } from "zod";
import { WebError } from "./errors.ts";
import type { Fetcher } from "./ports.ts";
import type { ProviderSearch, SearchResult } from "./types.ts";

// last resort of the chain (ADR-0014): it costs money, so every answered request is billed to the caller

export type ProviderSearchStyle = "openrouter" | "options" | "deepseek" | "aitunnel" | "responses";

export interface ProviderSearchBackend {
  style: ProviderSearchStyle;
  baseUrl: string;
  headers: Record<string, string>;
  model: string;
  /** parameters the provider wants with every chat request */
  extras?: Record<string, unknown> | undefined;
  /** `guardedFetch` of the core */
  fetch: Fetcher;
}

/** What one search cost: the usage of a chat request, or a flat price per search */
export type SearchBill =
  | { kind: "tokens"; usage: z.output<typeof UsageSchema> }
  | { kind: "flat"; model: string; usd: number };

/** DeepSeek charges $0.75 per thousand successful searches, empty answers are free */
export const DEEPSEEK_SEARCH_USD = 0.75 / 1000;
const TIMEOUT_MS = 60_000;
const SNIPPET_CHARS = 600;
const PROMPT =
  "Search the web for the query and answer briefly with the facts found, naming the sources.";

const UsageSchema = z.looseObject({
  prompt_tokens: z.number(),
  completion_tokens: z.number(),
  total_tokens: z.number(),
});

const ChatSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullish(),
          annotations: z
            .array(
              z.object({
                type: z.string(),
                url_citation: z
                  .object({
                    url: z.string(),
                    title: z.string().optional(),
                    content: z.string().optional(),
                  })
                  .optional(),
              }),
            )
            .optional()
            .catch(undefined),
        }),
      }),
    )
    .min(1),
  usage: UsageSchema.optional().catch(undefined),
});

const DeepSeekSchema = z.object({
  results: z.array(
    z.object({
      title: z.string(),
      url: z.string(),
      summary: z.string().catch(""),
      date: z.string().nullish(),
    }),
  ),
});

const ResponsesSchema = z.object({
  output: z.array(
    z.object({
      content: z
        .array(
          z.object({
            text: z.string().optional(),
            annotations: z
              .array(
                z.object({
                  type: z.string(),
                  url: z.string().optional(),
                  title: z.string().optional(),
                }),
              )
              .optional(),
          }),
        )
        .optional(),
    }),
  ),
  usage: z
    .looseObject({ input_tokens: z.number(), output_tokens: z.number(), total_tokens: z.number() })
    .optional(),
});

interface Cited {
  url: string;
  title: string | undefined;
  quote: string | undefined;
}

/** Cited pages as results; a provider that cites without quoting leaves its whole answer on the first source */
const resultsOf = (cited: readonly Cited[], answer: string): SearchResult[] =>
  cited.map((source, index) => ({
    title: source.title || source.url,
    url: source.url,
    snippet: source.quote?.slice(0, SNIPPET_CHARS) ?? (index === 0 ? answer : ""),
    source: "provider",
  }));

/** What each style of chat completions adds to ask for a search */
const searchParams = (style: "openrouter" | "options" | "aitunnel", limit: number): object => {
  switch (style) {
    case "openrouter":
      return { plugins: [{ id: "web", max_results: limit }] };
    case "options":
      return { web_search_options: {} };
    case "aitunnel":
      return {
        tools: [{ type: "aitunnel:web_search", parameters: { max_results: limit, max_uses: 1 } }],
      };
    default:
      return style satisfies never;
  }
};

export function createProviderSearch(
  backend: ProviderSearchBackend,
  bill: (cost: SearchBill) => Promise<void>,
): ProviderSearch {
  async function post(url: string | URL, body: object, signal?: AbortSignal): Promise<unknown> {
    const timeout = AbortSignal.timeout(TIMEOUT_MS);
    const response = await backend.fetch(url, {
      method: "POST",
      headers: {
        ...backend.headers,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    // the body may repeat what was sent, so only the status goes further
    if (!response.ok) {
      throw new WebError("http_status", `The provider's search answered HTTP ${response.status}`);
    }
    return response.json();
  }

  async function deepSeek(
    query: string,
    limit: number,
    signal?: AbortSignal,
  ): Promise<SearchResult[]> {
    // the path is absolute: the base address may or may not end with /v1
    const { results } = DeepSeekSchema.parse(
      await post(new URL("/v1/tools/search", backend.baseUrl), { query, count: limit }, signal),
    );
    if (results.length > 0) {
      await bill({ kind: "flat", model: "deepseek-search", usd: DEEPSEEK_SEARCH_USD });
    }
    return results.map((result) => ({
      title: result.title || result.url,
      url: result.url,
      snippet: result.summary.slice(0, SNIPPET_CHARS),
      source: "provider",
      ...(result.date && { publishedAt: result.date }),
    }));
  }

  async function chat(
    style: "openrouter" | "options" | "aitunnel",
    query: string,
    limit: number,
    signal?: AbortSignal,
  ): Promise<SearchResult[]> {
    const answer = ChatSchema.parse(
      await post(
        `${backend.baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          ...backend.extras,
          model: backend.model,
          messages: [
            { role: "system", content: PROMPT },
            { role: "user", content: query },
          ],
          ...searchParams(style, limit),
        },
        signal,
      ),
    );
    if (answer.usage) await bill({ kind: "tokens", usage: answer.usage });
    const message = answer.choices[0]?.message;
    const text = (message?.content ?? "").slice(0, SNIPPET_CHARS);
    const cited = (message?.annotations ?? []).flatMap(({ type, url_citation: source }) =>
      type === "url_citation" && source
        ? [{ url: source.url, title: source.title, quote: source.content }]
        : [],
    );
    return resultsOf(cited, text);
  }

  async function responses(
    query: string,
    limit: number,
    signal?: AbortSignal,
  ): Promise<SearchResult[]> {
    const answer = ResponsesSchema.parse(
      await post(
        `${backend.baseUrl.replace(/\/$/, "")}/responses`,
        {
          model: backend.model,
          instructions: PROMPT,
          input: query,
          tools: [{ type: "web_search" }],
        },
        signal,
      ),
    );
    if (answer.usage) {
      const { input_tokens: input, output_tokens: output, ...rest } = answer.usage;
      // the meter reads the usage of chat completions, the cost fields keep their names
      await bill({
        kind: "tokens",
        usage: { ...rest, prompt_tokens: input, completion_tokens: output },
      });
    }
    const parts = answer.output.flatMap((item) => item.content ?? []);
    const text = parts
      .map((part) => part.text ?? "")
      .join("")
      .slice(0, SNIPPET_CHARS);
    const cited = parts
      .flatMap((part) => part.annotations ?? [])
      .flatMap(({ type, url, title }) =>
        type === "url_citation" && url ? [{ url, title, quote: undefined }] : [],
      );
    // one page may be cited in several places
    const pages = [...new Map(cited.map((source) => [source.url, source])).values()];
    return resultsOf(pages.slice(0, limit), text);
  }

  return {
    search(query, options, signal) {
      switch (backend.style) {
        case "deepseek":
          return deepSeek(query, options.limit, signal);
        case "openrouter":
        case "options":
        case "aitunnel":
          return chat(backend.style, query, options.limit, signal);
        case "responses":
          return responses(query, options.limit, signal);
        default:
          return backend.style satisfies never;
      }
    },
  };
}
