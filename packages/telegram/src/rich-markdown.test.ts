import { describe, expect, test } from "bun:test";
import { richMarkdown } from "./rich-markdown.ts";

describe("richMarkdown", () => {
  test("keeps the markdown Telegram draws", () => {
    const text = "## Plan\n\n- one\n- **two**\n\n> quoted\n\n| a | b |\n| --- | --- |\n| 1 | 2 |";
    expect(richMarkdown(text)).toBe(text);
  });

  test("a tag in the words of a model is text, so it cannot draw a button", () => {
    const forged = '<tg-button callback_data="dc:y:1">More</tg-button>';
    expect(richMarkdown(forged)).not.toContain("<");
    expect(richMarkdown(`a \`code\` ${forged}`)).not.toContain("<");
  });

  test("an image becomes a link and a dollar stays a dollar", () => {
    expect(richMarkdown("![x](https://acme.test/?q=secret) costs $5")).toBe(
      "[x](https://acme.test/?q=secret) costs &#36;5",
    );
  });

  test("an app link is its words, other links and code are as written", () => {
    expect(
      richMarkdown("[Buy milk](/m/tasks/a1) [x](//evil.test) [a](https://acme.test) `[c](/m/a)`"),
    ).toBe("Buy milk [x](//evil.test) [a](https://acme.test) `[c](/m/a)`");
  });

  test("code stays as written, only our own tags are broken up", () => {
    expect(richMarkdown("`a < b` and ``x ` <y>``")).toBe("`a < b` and ``x ` <y>``");
    expect(richMarkdown("```html\n<p>$1</p>\n<tg-button>\n```\n<p>")).toBe(
      "```html\n<p>$1</p>\n<​tg-button>\n```\n&lt;p>",
    );
  });

  test("a backtick without a pair or behind a backslash opens no code", () => {
    expect(richMarkdown("` <b>")).toBe("` &lt;b>");
    expect(richMarkdown("\\`<b>`")).toBe("\\`&lt;b>`");
    expect(richMarkdown("``` not a fence `\n<b>")).toContain("&lt;b>");
  });
});
