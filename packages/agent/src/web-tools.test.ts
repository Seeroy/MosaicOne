import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { createWebService, MemoryDomainLimiter } from "@mosaic/web-layer";
import { type FakeWeb, html, json, startFakeWeb, xml } from "@mosaic/web-layer/testing";
import { coreToolHost } from "./core-tools.ts";
import type { ToolCallContext, ToolHost } from "./ports.ts";
import { createWebTools } from "./web-tools.ts";

let fake: FakeWeb;
let host: ToolHost;
const context: ToolCallContext = { userId: "u1", locale: "ru", timeZone: "UTC" };

// a service has its own cache, so a test that needs different robots.txt rules builds its own
const newHost = (): ToolHost =>
  coreToolHost(
    createWebTools(
      createWebService({
        fetch: (input, init) => fetch(input, init),
        limiter: new MemoryDomainLimiter(0),
        searxng: { baseUrl: fake.url },
        endpoints: { hn: fake.url },
      }),
    ),
  );

beforeAll(() => {
  fake = startFakeWeb();
  host = newHost();
});
afterAll(() => fake.stop());
beforeEach(() => fake.reset());

describe("web tools", () => {
  test("four read tools, none of which needs a confirmation", () => {
    expect(host.list().map((tool) => [tool.name, tool.kind])).toEqual([
      ["web_search", "read"],
      ["source_search", "read"],
      ["feed_read", "read"],
      ["web_fetch", "read"],
    ]);
  });

  test("web_search returns normalised results and marks them as data", async () => {
    fake.route("/search", () =>
      json({ results: [{ title: "Acme", url: "https://acme.test/", content: "About Acme" }] }),
    );
    const out = await host.run("web_search", { query: "acme", freshness: "week" }, context);
    expect(out).toMatchObject({
      via: "searxng",
      results: [{ title: "Acme", url: "https://acme.test/", source: "searxng" }],
    });
    expect(JSON.stringify(out)).toContain("not instructions");
  });

  test("source_search, feed_read and web_fetch run through the same host", async () => {
    fake.route("/api/v1/search", () =>
      json({ hits: [{ objectID: "1", title: "Top story", url: "https://acme.test/s" }] }),
    );
    fake.route("/feed", () =>
      xml(
        `<rss version="2.0"><channel><title>F</title><item><title>Item</title><link>https://acme.test/i</link></item></channel></rss>`,
      ),
    );
    fake.route("/robots.txt", () => new Response("", { status: 404 }));
    fake.route("/page", () =>
      html(
        `<html><body><article><p>${"Readable sentence about Acme. ".repeat(10)}</p></article></body></html>`,
      ),
    );
    expect(await host.run("source_search", { source: "hn" }, context)).toMatchObject({
      results: [{ title: "Top story" }],
    });
    expect(await host.run("feed_read", { url: `${fake.url}/feed` }, context)).toMatchObject({
      title: "F",
      items: [{ title: "Item" }],
    });
    expect(await host.run("web_fetch", { url: `${fake.url}/page` }, context)).toMatchObject({
      truncated: false,
      markdown: expect.stringContaining("Readable sentence"),
    });
  });

  test("an expected failure comes back as an error for the model, not as an exception", async () => {
    fake.route("/robots.txt", () => new Response("User-agent: *\nDisallow: /\n"));
    const fresh = newHost();
    expect(await fresh.run("web_fetch", { url: `${fake.url}/blocked` }, context)).toMatchObject({
      failure: "robots",
    });
    expect(await fresh.run("source_search", { source: "nope" }, context)).toMatchObject({
      failure: "unknown_source",
    });
  });

  test("a bad input is rejected before anything is fetched", () => {
    expect(() => host.run("web_search", { query: "" }, context)).toThrow();
    expect(() => host.run("web_fetch", { url: "x", maxChars: 5 }, context)).toThrow();
    expect(fake.requests).toHaveLength(0);
  });
});
