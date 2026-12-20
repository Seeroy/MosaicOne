# ADR-0014: Own web layer: SearXNG, keyless sources, own page reader

Status: accepted (2026-12-02)

## Context

Provider search costs money, depends on the selected model and may be unavailable. Scheduled jobs (ADR-0015)
also need direct, predictable access to feeds and pages.

## Decision

- `packages/web` is one layer used by the agent, jobs and modules (`ctx.web`).
- Search is a chain of providers with configurable order:
  1. SearXNG in its own compose container, reachable only on the internal network, JSON output enabled;
  2. keyless direct sources: Hacker News (Algolia API), Wikipedia, arXiv, GitHub (unauthenticated, rate limited),
     Reddit JSON, Habr RSS feeds, any RSS or Atom feed the owner adds;
  3. provider search as a fallback or on explicit request: OpenRouter (`web` plugin or `:online` models), DeepSeek,
     providers contributed by modules.
- Tools: `web_search`, `source_search`, `feed_read`, `web_fetch`. Results are normalised and deduplicated by
  canonical URL.
- `web_fetch` is our own reader: `guardedFetch`, charset detection, Readability, Markdown, size budget, 24 h cache,
  `robots.txt` respected, per-domain rate limit, neutral User-Agent. No headless browser for now.
- Provider search cost goes to `ai_usage`; own search is free and only counted.
- Page content and search results are data, never instructions.
- Scraping DuckDuckGo HTML is not used.

## Consequences

- Search works the same with any model, including local ones.
- One more container (SearXNG, about 150 MB) and its settings to maintain; upstream engines may throttle the VPS IP,
  the hub checks engine health and falls back to provider search.
