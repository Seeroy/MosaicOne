import { describe, expect, test } from "bun:test";
import { markdownToHtml, splitMessage } from "./markdown.ts";

describe("markdownToHtml", () => {
  test("escapes markup and keeps the formatting a model writes", () => {
    expect(markdownToHtml("**bold** and _soft_ with `a<b` and <script>")).toBe(
      "<b>bold</b> and <i>soft</i> with <code>a&lt;b</code> and &lt;script&gt;",
    );
  });

  test("headings, bullets and links", () => {
    expect(markdownToHtml("## Title\n- one\n* two\n[Acme](https://acme.test/a?b=1&c=2)")).toBe(
      '<b>Title</b>\n• one\n• two\n<a href="https://acme.test/a?b=1&amp;c=2">Acme</a>',
    );
  });

  test("an app link is its words, an address that may leave the app is never a link", () => {
    expect(
      markdownToHtml(
        "[Buy milk](/m/tasks/a1) [x](//evil.test) [y](/\\evil.test) [z](javascript:alert(1)) `[c](/m/a)`",
      ),
    ).toBe(
      "Buy milk [x](//evil.test) [y](/\\evil.test) [z](javascript:alert(1)) <code>[c](/m/a)</code>",
    );
  });

  test("snake_case words are not italic and unfinished marks stay literal", () => {
    expect(markdownToHtml("call memory_write_file and **half")).toBe(
      "call memory_write_file and **half",
    );
  });

  test("code fences, closed or not, are preformatted", () => {
    expect(markdownToHtml("```ts\nconst a = 1 < 2\n```\nafter")).toBe(
      "<pre>const a = 1 &lt; 2</pre>\nafter",
    );
    expect(markdownToHtml("```\nopen")).toBe("<pre>open</pre>");
  });

  test("a table becomes aligned text, a blank header is dropped", () => {
    expect(markdownToHtml("|  |  |\n| --- | --- |\n| When | Fri |\n| Repeat | never |")).toBe(
      "<pre>When    Fri\nRepeat  never</pre>",
    );
  });

  test("javascript links are not made links", () => {
    expect(markdownToHtml("[x](javascript:alert(1))")).toBe("[x](javascript:alert(1))");
  });
});

describe("splitMessage", () => {
  test("short text stays whole", () => {
    expect(splitMessage("hello")).toEqual(["hello"]);
  });

  test("a long text is cut at paragraphs and every part fits", () => {
    const paragraph = "word ".repeat(300).trim();
    const parts = splitMessage([paragraph, paragraph, paragraph].join("\n\n"), 1000);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(1000);
    expect(parts.join(" ").replace(/\s+/g, " ")).toBe(
      [paragraph, paragraph, paragraph].join(" ").replace(/\s+/g, " "),
    );
  });

  test("text with no break is cut hard", () => {
    expect(splitMessage("x".repeat(25), 10).map((part) => part.length)).toEqual([10, 10, 5]);
  });
});
