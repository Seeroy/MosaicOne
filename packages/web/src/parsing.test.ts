import { describe, expect, test } from "bun:test";
import { canonicalUrl, dedupeByUrl } from "./canonical-url.ts";
import { WebError } from "./errors.ts";
import { parseFeed } from "./feeds.ts";
import { decodeBody } from "./http.ts";
import { cutToBudget, readArticle } from "./reader.ts";
import { isAllowedBy, parseRobots } from "./robots.ts";

describe("canonicalUrl", () => {
  test("drops tracking, fragment, www and the trailing slash", () => {
    expect(canonicalUrl("https://www.Example.com/post/?utm_source=x&b=2&a=1#top")).toBe(
      "https://example.com/post?a=1&b=2",
    );
  });

  test("dedupeByUrl keeps the first of the same page", () => {
    const items = dedupeByUrl([
      { url: "https://a.test/x?utm_medium=rss", n: 1 },
      { url: "https://a.test/x/", n: 2 },
      { url: "https://a.test/y", n: 3 },
    ]);
    expect(items.map((item) => item.n)).toEqual([1, 3]);
  });
});

describe("robots.txt", () => {
  const file = `
User-agent: *
Disallow: /private/
Allow: /private/open
Disallow: /*.pdf$

User-agent: MosaicBot
Disallow: /secret
`;

  test("the longest rule wins and wildcards work", () => {
    const rules = parseRobots(file, "OtherBot");
    expect(isAllowedBy(rules, "/private/page")).toBe(false);
    expect(isAllowedBy(rules, "/private/open/page")).toBe(true);
    expect(isAllowedBy(rules, "/docs/a.pdf")).toBe(false);
    expect(isAllowedBy(rules, "/docs/a.pdf.html")).toBe(true);
    expect(isAllowedBy(rules, "/blog")).toBe(true);
  });

  test("a group naming our agent replaces the * group", () => {
    const rules = parseRobots(file.replace("MosaicBot", "MosaicOne"), "MosaicOne");
    expect(isAllowedBy(rules, "/secret/x")).toBe(false);
    expect(isAllowedBy(rules, "/private/x")).toBe(true);
  });

  test("an empty Disallow allows everything", () => {
    expect(isAllowedBy(parseRobots("User-agent: *\nDisallow:\n", "x"), "/any")).toBe(true);
  });
});

describe("parseFeed", () => {
  test("RSS 2.0 with HTML in the description", () => {
    const feed = parseFeed(`<?xml version="1.0"?>
<rss version="2.0"><channel><title>Acme Blog</title>
<item><title>First &amp; best</title><link>https://acme.test/1</link>
<description>&lt;p&gt;Hello &lt;b&gt;world&lt;/b&gt;&lt;/p&gt;</description>
<pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate></item>
<item><title>No link</title></item>
</channel></rss>`);
    expect(feed.title).toBe("Acme Blog");
    expect(feed.items).toEqual([
      {
        title: "First & best",
        url: "https://acme.test/1",
        summary: "Hello world",
        publishedAt: "2026-12-01T10:00:00.000Z",
      },
    ]);
  });

  test("Atom picks the alternate link", () => {
    const feed = parseFeed(`<feed xmlns="http://www.w3.org/2005/Atom"><title>T</title>
<entry><title>E</title><link rel="self" href="https://acme.test/self"/>
<link rel="alternate" href="https://acme.test/e"/><summary>S</summary>
<updated>2026-12-02T08:30:00Z</updated></entry></feed>`);
    expect(feed.items[0]).toMatchObject({
      url: "https://acme.test/e",
      summary: "S",
      publishedAt: "2026-12-02T08:30:00.000Z",
    });
  });

  test("a page that is not a feed is bad_feed", () => {
    expect(() => parseFeed("<html><body>hi</body></html>")).toThrow(WebError);
  });
});

describe("reader", () => {
  const article = `<!doctype html><html><head><title>Acme news</title></head><body>
<nav><a href="/">Home</a></nav>
<article><h1>Release 2</h1>
<p>${"Acme shipped a new release with many changes. ".repeat(6)}</p>
<img src="/a.png" alt="picture"><p>See <a href="/changes">the changelog</a> and <a href="javascript:x()">this</a>.</p>
<script>alert(1)</script></article></body></html>`;

  test("turns the main text into Markdown without images and scripts", () => {
    const result = readArticle(article, "https://acme.test/news/2");
    expect(result.title).toBe("Acme news");
    expect(result.markdown).toContain("Acme shipped a new release");
    expect(result.markdown).toContain("[the changelog](https://acme.test/changes)");
    expect(result.markdown).not.toContain("alert(1)");
    expect(result.markdown).not.toContain("a.png");
    expect(result.markdown).not.toContain("javascript:");
  });

  test("a page without text is reported as empty", () => {
    expect(() =>
      readArticle("<html><body><div id='app'></div></body></html>", "https://a.test"),
    ).toThrow("no readable text");
  });

  test("cutToBudget stops at a paragraph", () => {
    const text = `${"a".repeat(70)}\n\n${"b".repeat(60)}`;
    expect(cutToBudget(text, 100)).toEqual({ text: "a".repeat(70), truncated: true });
    expect(cutToBudget("short", 100)).toEqual({ text: "short", truncated: false });
  });
});

const encodeCp1251 = (text: string): Uint8Array =>
  Uint8Array.from(text, (char) => {
    const code = char.charCodeAt(0);
    return code >= 0x410 && code <= 0x44f ? code - 0x410 + 0xc0 : code;
  });

const html = (head: string): Uint8Array =>
  Uint8Array.from([...new TextEncoder().encode(head), ...encodeCp1251("Мир")]);

describe("decodeBody", () => {
  test("uses the charset of the header", () => {
    expect(decodeBody(encodeCp1251("Привет"), "text/html; charset=windows-1251")).toBe("Привет");
  });

  test("falls back to a meta tag, then to UTF-8", () => {
    expect(decodeBody(html('<meta charset="windows-1251">'), "text/html")).toContain("Мир");
    expect(decodeBody(new TextEncoder().encode("Мир"), "")).toBe("Мир");
  });
});
