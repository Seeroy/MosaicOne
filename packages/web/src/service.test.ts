import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { WebError } from "./errors.ts";
import { MemoryDomainLimiter, MemoryWebCache } from "./ports.ts";
import {
  createProviderSearch,
  DEEPSEEK_SEARCH_USD,
  type ProviderSearchStyle,
  type SearchBill,
} from "./provider-search.ts";
import { createWebService, type WebService } from "./service.ts";
import { type FakeWeb, html, json, startFakeWeb, text, xml } from "./testing/fake-web.ts";
import type { CustomSource, SearchResult } from "./types.ts";

let fake: FakeWeb;
const NO_WAIT = new MemoryDomainLimiter(0);

beforeAll(() => {
  fake = startFakeWeb();
});
afterAll(() => fake.stop());

const article = (heading: string): string =>
  `<html><head><title>${heading}</title></head><body><article><h1>${heading}</h1>` +
  `<p>${"The reader keeps the main text of a page and drops the rest. ".repeat(8)}</p>` +
  `<p>Second paragraph with <a href="/more">a link</a>.</p></article></body></html>`;

function service(extra: Partial<Parameters<typeof createWebService>[0]> = {}): WebService {
  return createWebService({
    fetch: (input, init) => fetch(input, init),
    cache: new MemoryWebCache(),
    limiter: NO_WAIT,
    endpoints: {
      hn: fake.url,
      wikipedia: fake.url,
      arxiv: fake.url,
      github: fake.url,
      reddit: fake.url,
      habr: fake.url,
    },
    ...extra,
  });
}

beforeEach(() => fake.reset());

describe("web_fetch", () => {
  test("reads a page into Markdown and serves the second read from the cache", async () => {
    fake.route("/post", () => html(article("Acme post")));
    const web = service();
    const first = await web.fetchPage(`${fake.url}/post`);
    expect(first.cached).toBe(false);
    expect(first.markdown).toContain("main text of a page");
    expect(first.markdown).toContain(`[a link](${fake.url}/more)`);
    const second = await web.fetchPage(`${fake.url}/post`);
    expect(second.cached).toBe(true);
    expect(fake.count("/post")).toBe(1);
  });

  test("sends a neutral User-Agent", async () => {
    fake.route("/ua", () => html(article("UA")));
    await service().fetchPage(`${fake.url}/ua`);
    const request = fake.requests.find((entry) => entry.path === "/ua");
    expect(request?.headers.get("user-agent")).toMatch(/^MosaicOne\//);
  });

  test("respects robots.txt", async () => {
    fake.route("/robots.txt", () => text("User-agent: *\nDisallow: /closed\n"));
    fake.route("/closed/page", () => html(article("Closed")));
    fake.route("/open/page", () => html(article("Open")));
    const web = service();
    await expect(web.fetchPage(`${fake.url}/closed/page`)).rejects.toMatchObject({
      failure: "robots",
    });
    expect((await web.fetchPage(`${fake.url}/open/page`)).title).toBe("Open");
    expect(fake.count("/closed/page")).toBe(0);
    // the rules are cached, robots.txt is asked once per origin
    expect(fake.count("/robots.txt")).toBe(1);
  });

  test("an unreadable robots.txt closes the site for a while", async () => {
    fake.route("/robots.txt", () => new Response("boom", { status: 503 }));
    fake.route("/x", () => html(article("X")));
    expect(service().fetchPage(`${fake.url}/x`)).rejects.toMatchObject({ failure: "robots" });
  });

  test("follows redirects hop by hop", async () => {
    fake.route("/robots.txt", () => new Response("", { status: 404 }));
    fake.route("/old", () => new Response(null, { status: 301, headers: { location: "/new" } }));
    fake.route("/new", () => html(article("Moved")));
    const page = await service().fetchPage(`${fake.url}/old`);
    expect(page.url).toBe(`${fake.url}/new`);
  });

  test("a redirect into a refused address is blocked, not followed", async () => {
    fake.route("/robots.txt", () => new Response("", { status: 404 }));
    fake.route(
      "/bounce",
      () => new Response(null, { status: 302, headers: { location: "http://10.0.0.1/admin" } }),
    );
    const refusing = service({
      fetch: (input, init) => {
        if (String(input).includes("10.0.0.1")) {
          const error = new Error("Endpoint rejected: Local and private addresses are not allowed");
          error.name = "EndpointRejectedError";
          return Promise.reject(error);
        }
        return fetch(input, init);
      },
    });
    expect(refusing.fetchPage(`${fake.url}/bounce`)).rejects.toMatchObject({ failure: "blocked" });
  });

  test("cuts to the budget and reports it", async () => {
    fake.route("/robots.txt", () => new Response("", { status: 404 }));
    const paragraph = `<p>${"Long text about a topic that goes on. ".repeat(20)}</p>`;
    fake.route("/long", () =>
      html(`<html><body><article>${paragraph.repeat(10)}</article></body></html>`),
    );
    const page = await service().fetchPage(`${fake.url}/long`, { maxChars: 2000 });
    expect(page.truncated).toBe(true);
    expect(page.markdown.length).toBeLessThanOrEqual(2000);
  });

  test("reads plain text, refuses binary and empty pages, reports bad statuses", async () => {
    fake.route("/robots.txt", () => new Response("", { status: 404 }));
    fake.route("/notes.txt", () => text("plain notes"));
    fake.route(
      "/file.pdf",
      () => new Response("%PDF", { headers: { "content-type": "application/pdf" } }),
    );
    fake.route("/spa", () => html("<html><body><div id='root'></div></body></html>"));
    fake.route("/boom", () => html("error", 500));
    const web = service();
    expect((await web.fetchPage(`${fake.url}/notes.txt`)).markdown).toBe("plain notes");
    expect(web.fetchPage(`${fake.url}/file.pdf`)).rejects.toMatchObject({
      failure: "unsupported_type",
    });
    expect(web.fetchPage(`${fake.url}/spa`)).rejects.toMatchObject({ failure: "empty" });
    expect(web.fetchPage(`${fake.url}/boom`)).rejects.toMatchObject({ failure: "http_status" });
    expect(web.fetchPage("ftp://x.test/a")).rejects.toMatchObject({ failure: "invalid_url" });
  });

  test("stops reading past the size cap but still answers", async () => {
    fake.route("/robots.txt", () => new Response("", { status: 404 }));
    const huge = `<html><body><article><p>${"word ".repeat(600_000)}</p></article></body></html>`;
    fake.route("/huge", () => html(huge));
    const page = await service().fetchPage(`${fake.url}/huge`, { maxChars: 5000 });
    expect(page.truncated).toBe(true);
  });
});

describe("per-domain limit", () => {
  test("requests to one host are spaced, other hosts are not delayed", async () => {
    const limiter = new MemoryDomainLimiter(60);
    const started = Date.now();
    await Promise.all([limiter.wait("a.test"), limiter.wait("a.test"), limiter.wait("a.test")]);
    expect(Date.now() - started).toBeGreaterThanOrEqual(110);
    const other = Date.now();
    await limiter.wait("b.test");
    expect(Date.now() - other).toBeLessThan(40);
  });
});

const listing = (title: string): Response =>
  json({
    data: {
      children: [
        {
          data: {
            title,
            permalink: "/r/acme/comments/1/x/",
            score: 10,
            num_comments: 2,
            created_utc: 1764660000,
          },
        },
      ],
    },
  });

const habrFeed = (title: string): Response =>
  xml(
    `<rss version="2.0"><channel><title>Habr</title><item><title>${title}</title><link>https://habr.com/ru/articles/1/</link><description>Text</description></item></channel></rss>`,
  );

describe("direct sources", () => {
  test("hn: front page and search", async () => {
    fake.route("/api/v1/search", (request) => {
      expect(request.search).toContain("tags=front_page");
      return json({
        hits: [
          {
            objectID: "1",
            title: "Show: a tool",
            url: "https://acme.test/tool",
            points: 120,
            num_comments: 30,
            created_at: "2026-12-01T10:00:00Z",
          },
          { objectID: "2", title: "Ask: anything", url: null, points: 5, num_comments: 1 },
          { objectID: "3", title: null },
        ],
      });
    });
    const out = await service().sourceSearch("hn", "");
    expect(out.results.map((r) => r.url)).toEqual([
      "https://acme.test/tool",
      "https://news.ycombinator.com/item?id=2",
    ]);
    expect(out.results[0]?.snippet).toContain("120 points");
  });

  test("hn with a freshness window asks for the newest first", async () => {
    fake.route("/api/v1/search_by_date", (request) => {
      expect(request.search).toContain("numericFilters=created_at_i%3E");
      return json({ hits: [] });
    });
    await service({ now: () => new Date("2026-12-02T00:00:00Z") }).sourceSearch("hn", "rust", {
      freshness: "week",
    });
    expect(fake.count("/api/v1/search_by_date")).toBe(1);
  });

  test("wikipedia", async () => {
    fake.route("/w/api.php", () =>
      json({
        query: {
          search: [
            {
              title: "Bun (software)",
              snippet: "A <span>fast</span> runtime",
              timestamp: "2026-11-01T00:00:00Z",
            },
          ],
        },
      }),
    );
    const [hit] = (await service().sourceSearch("wikipedia", "bun", { lang: "en" })).results;
    expect(hit).toMatchObject({
      title: "Bun (software)",
      url: `${fake.url}/wiki/Bun_(software)`,
      snippet: "A fast runtime",
    });
  });

  test("arxiv", async () => {
    fake.route("/api/query", () =>
      xml(`<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Attention paper</title>
<link href="http://arxiv.org/abs/1" rel="alternate"/><summary>About attention.</summary>
<published>2026-11-30T00:00:00Z</published></entry></feed>`),
    );
    const { results } = await service().sourceSearch("arxiv", "attention");
    expect(results[0]).toMatchObject({ title: "Attention paper", source: "arxiv" });
  });

  test("github: repositories and the releases of owner/repo", async () => {
    fake.route("/search/repositories", () =>
      json({
        items: [
          {
            full_name: "acme/tool",
            html_url: "https://github.com/acme/tool",
            description: "A tool",
            stargazers_count: 42,
            language: "TypeScript",
          },
        ],
      }),
    );
    fake.route("/repos/acme/tool/releases", () =>
      json([
        {
          name: "v2",
          tag_name: "v2.0.0",
          html_url: "https://github.com/acme/tool/releases/v2",
          body: "Notes\n\nmore",
          published_at: "2026-12-01T00:00:00Z",
        },
      ]),
    );
    const web = service();
    expect((await web.sourceSearch("github", "tool")).results[0]?.snippet).toContain("42 stars");
    expect((await web.sourceSearch("github", "acme/tool")).results[0]?.title).toBe("acme/tool v2");
  });

  test("reddit: search and the top of a subreddit", async () => {
    fake.route("/search.json", () => listing("searched"));
    fake.route("/r/acme/top.json", () => listing("topped"));
    const web = service();
    expect((await web.sourceSearch("reddit", "anything")).results[0]?.title).toBe("searched");
    const top = (await web.sourceSearch("reddit", "r/acme", { freshness: "day" })).results[0];
    expect(top?.title).toBe("topped");
    expect(top?.url).toBe(`${fake.url}/r/acme/comments/1/x/`);
  });

  test("habr: the best of the day, a hub and search", async () => {
    fake.route("/ru/rss/best/daily/", () => habrFeed("best"));
    fake.route("/ru/rss/hubs/backend/articles/", () => habrFeed("hub"));
    fake.route("/ru/rss/search/", () => habrFeed("found"));
    const web = service();
    expect((await web.sourceSearch("habr", "")).results[0]?.title).toBe("best");
    expect((await web.sourceSearch("habr", "hub:backend")).results[0]?.title).toBe("hub");
    expect((await web.sourceSearch("habr", "kotlin")).results[0]?.title).toBe("found");
  });

  test("an unknown source lists the known ones", async () => {
    expect(service().sourceSearch("nope", "x")).rejects.toThrow("Available: hn, wikipedia");
  });

  test("a source that fails is an error for source_search", async () => {
    fake.route("/api/v1/search", () => new Response("no", { status: 502 }));
    expect(service().sourceSearch("hn", "x")).rejects.toBeInstanceOf(WebError);
  });
});

const hit = (n: number, source = "searxng"): SearchResult => ({
  title: `Result ${n}`,
  url: `https://acme.test/${n}`,
  snippet: "s",
  source,
});

describe("web_search chain", () => {
  test("SearXNG answers first, results are normalised and deduplicated, then cached", async () => {
    fake.route("/search", (request) => {
      expect(new URL(`http://x${request.search}`).searchParams.get("format")).toBe("json");
      return json({
        results: [
          { title: "One", url: "https://acme.test/1?utm_source=x", content: " text " },
          { title: "One again", url: "https://www.acme.test/1" },
          { title: "Two", url: "https://acme.test/2", publishedDate: "2026-12-01T00:00:00Z" },
        ],
      });
    });
    const web = service({ searxng: { baseUrl: fake.url } });
    const first = await web.search({ query: "acme" });
    expect(first.via).toBe("searxng");
    expect(first.results.map((r) => r.title)).toEqual(["One", "Two"]);
    expect(first.results[1]?.publishedAt).toBe("2026-12-01T00:00:00.000Z");
    const second = await web.search({ query: "acme" });
    expect(second.cached).toBe(true);
    expect(fake.count("/search")).toBe(1);
  });

  test("a broken SearXNG falls through to the direct sources and says so", async () => {
    fake.route("/search", () => new Response("down", { status: 503 }));
    fake.route("/api/v1/search", () =>
      json({ hits: [{ objectID: "9", title: "From HN", url: "https://acme.test/hn" }] }),
    );
    fake.route("/w/api.php", () => json({ query: { search: [] } }));
    const out = await service({ searxng: { baseUrl: fake.url } }).search({
      query: "acme",
      limit: 5,
    });
    expect(out.via).toBe("sources");
    expect(out.results.map((r) => r.title)).toContain("From HN");
    expect(out.errors.map((e) => e.provider)).toContain("searxng");
  });

  test("when nothing answers the provider search is the last resort", async () => {
    const out = await service({
      providerSearch: { search: () => Promise.resolve([hit(7, "provider")]) },
    }).search({ query: "nothing here" });
    expect(out.via).toBe("provider");
    expect(out.results).toHaveLength(1);
  });

  test("with nothing configured and nothing found the answer is empty, not an error", async () => {
    const out = await service().search({ query: "zzz" });
    expect(out).toMatchObject({ via: "none", results: [] });
    expect(out.errors.length).toBeGreaterThan(0);
  });

  test("named sources skip the chain and merge one by one", async () => {
    fake.route("/api/v1/search", () =>
      json({
        hits: [
          { objectID: "1", title: "HN one", url: "https://acme.test/a" },
          { objectID: "2", title: "HN two", url: "https://acme.test/b" },
        ],
      }),
    );
    fake.route("/w/api.php", () =>
      json({ query: { search: [{ title: "Wiki one", snippet: "x" }] } }),
    );
    const out = await service({ searxng: { baseUrl: "http://127.0.0.1:1" } }).search({
      query: "q",
      sources: ["hn", "wikipedia"],
    });
    expect(out.results.map((r) => r.title)).toEqual(["HN one", "Wiki one", "HN two"]);
    expect(out.errors).toEqual([]);
  });

  test("the order of the chain is configurable", async () => {
    fake.route("/api/v1/search", () =>
      json({ hits: [{ objectID: "1", title: "HN", url: "https://acme.test/h" }] }),
    );
    fake.route("/search", () =>
      json({ results: [{ title: "Searx", url: "https://acme.test/s" }] }),
    );
    const out = await service({
      searxng: { baseUrl: fake.url },
      order: ["sources", "searxng"],
    }).search({ query: "q" });
    expect(out.via).toBe("sources");
  });
});

describe("feeds and the owner's own sources", () => {
  const habrLike = `<rss version="2.0"><channel><title>Acme Blog</title>
<item><title>New kernel release</title><link>https://acme.test/k</link><description>Linux news</description><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item>
<item><title>Old post about cats</title><link>https://acme.test/c</link><description>Cats</description><pubDate>Mon, 01 Jun 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const own: CustomSource[] = [
    { slug: "acme-blog", title: "Acme Blog", url: "", enabled: true },
    { slug: "muted", title: "Muted", url: "", enabled: false },
  ];

  test("feed_read by address with a since filter, cached", async () => {
    fake.route("/feed.xml", () => xml(habrLike));
    const web = service();
    const feed = await web.feedRead(`${fake.url}/feed.xml`, { since: "2026-11-01T00:00:00Z" });
    expect(feed.title).toBe("Acme Blog");
    expect(feed.items.map((i) => i.title)).toEqual(["New kernel release"]);
    expect((await web.feedRead(`${fake.url}/feed.xml`)).items).toHaveLength(2);
    expect(fake.count("/feed.xml")).toBe(1);
  });

  test("an own source is read by its slug and filtered by the query", async () => {
    fake.route("/own.xml", () => xml(habrLike));
    const sources = own.map((entry) => ({ ...entry, url: `${fake.url}/own.xml` }));
    const web = service({ customSources: { list: () => Promise.resolve(sources) } });
    expect((await web.feedRead("acme-blog")).items).toHaveLength(2);
    expect((await web.sourceSearch("acme-blog", "kernel")).results.map((r) => r.title)).toEqual([
      "New kernel release",
    ]);
    const mixed = await web.search({ query: "cats", sources: ["acme-blog", "muted"] });
    expect(mixed.results.map((r) => r.title)).toEqual(["Old post about cats"]);
    expect(mixed.errors[0]?.provider).toBe("muted");
  });

  test("not a feed is reported as bad_feed", async () => {
    fake.route("/page.html", () => html("<html>hi</html>"));
    expect(service().feedRead(`${fake.url}/page.html`)).rejects.toMatchObject({
      failure: "bad_feed",
    });
  });

  test("an unknown name is not a feed", async () => {
    expect(service().feedRead("nothing")).rejects.toMatchObject({ failure: "unknown_source" });
  });
});

const backend = (style: ProviderSearchStyle) => ({
  style,
  baseUrl: `${fake.url}/v1`,
  headers: { authorization: "Bearer test" },
  model: "m",
  fetch: (input: string | URL, init?: RequestInit) => fetch(input, init),
});

describe("the search of a model provider", () => {
  test("OpenRouter: citations become results and the tokens are billed", async () => {
    fake.route("/v1/chat/completions", () =>
      json({
        choices: [
          {
            message: {
              content: "Acme released version 2.",
              annotations: [
                { type: "url_citation", url_citation: { url: "https://acme.test/2", title: "v2" } },
              ],
            },
          },
        ],
        usage: { prompt_tokens: 5, completion_tokens: 7, total_tokens: 12, cost: 0.02 },
      }),
    );
    const bills: SearchBill[] = [];
    const web = service({
      order: ["provider"],
      providerSearch: createProviderSearch(backend("openrouter"), async (bill) => {
        bills.push(bill);
      }),
    });
    const outcome = await web.search({ query: "acme release" });
    expect(outcome.via).toBe("provider");
    expect(outcome.results).toEqual([
      {
        title: "v2",
        url: "https://acme.test/2",
        snippet: "Acme released version 2.",
        source: "provider",
      },
    ]);
    expect(bills).toMatchObject([{ kind: "tokens", usage: { cost: 0.02 } }]);
  });

  test("DeepSeek: a flat price per search that found something, asked by name", async () => {
    fake.route("/v1/tools/search", () =>
      json({ results: [{ title: "Acme", url: "https://acme.test", summary: "About Acme" }] }),
    );
    const bills: SearchBill[] = [];
    const web = service({
      providerSearch: createProviderSearch(backend("deepseek"), async (bill) => {
        bills.push(bill);
      }),
    });
    const outcome = await web.search({ query: "acme", sources: ["provider"] });
    expect(outcome.results.map((result) => result.url)).toEqual(["https://acme.test"]);
    expect(bills).toEqual([{ kind: "flat", model: "deepseek-search", usd: DEEPSEEK_SEARCH_USD }]);
  });

  test("AITunnel: its server tool is asked for in chat completions", async () => {
    const asked: string[] = [];
    fake.route("/v1/chat/completions", () => json({ choices: [{ message: { content: "none" } }] }));
    const search = createProviderSearch(
      {
        ...backend("aitunnel"),
        fetch: (input, init) => {
          asked.push(String(init?.body));
          return fetch(input, init);
        },
      },
      async () => undefined,
    );
    await search.search("acme", { limit: 3 });
    expect(asked[0]).toContain('"type":"aitunnel:web_search","parameters":{"max_results":3');
  });

  test("a Responses endpoint: cited pages become results and the cost in roubles is billed", async () => {
    const cited = { type: "url_citation", url: "https://acme.test/2", title: "v2" };
    fake.route("/v1/responses", () =>
      json({
        output: [
          { type: "web_search_call" },
          {
            type: "message",
            content: [
              { type: "output_text", text: "Version 2 is out.", annotations: [cited, cited] },
            ],
          },
        ],
        usage: { input_tokens: 5, output_tokens: 7, total_tokens: 12, cost_rub: 1.2 },
      }),
    );
    const bills: SearchBill[] = [];
    const search = createProviderSearch(backend("responses"), async (bill) => {
      bills.push(bill);
    });
    expect(await search.search("acme", { limit: 5 })).toEqual([
      { title: "v2", url: "https://acme.test/2", snippet: "Version 2 is out.", source: "provider" },
    ]);
    expect(bills).toMatchObject([
      { kind: "tokens", usage: { prompt_tokens: 5, completion_tokens: 7, cost_rub: 1.2 } },
    ]);
  });

  test("a refusal of the provider is reported, not thrown", async () => {
    fake.route("/v1/chat/completions", () => new Response("no", { status: 402 }));
    const web = service({
      order: ["provider"],
      providerSearch: createProviderSearch(backend("options"), async () => undefined),
    });
    const outcome = await web.search({ query: "acme" });
    expect(outcome.results).toEqual([]);
    expect(outcome.errors[0]?.message).toContain("HTTP 402");
  });
});
