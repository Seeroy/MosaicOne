import { describe, expect, test } from "bun:test";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownBlocks } from "./markdown-blocks.ts";

const parsed = (text: string) =>
  createElement(ReactMarkdown, { remarkPlugins: [remarkGfm], skipHtml: true, children: text });

// the line breaks react-markdown puts between top blocks carry nothing
const html = (texts: readonly string[]): string =>
  renderToStaticMarkup(
    createElement(Fragment, null, ...texts.map((text) => parsed(text))),
  ).replaceAll("\n", "");

const ANSWERS = [
  "# Acme\n\nThe first paragraph\nwith a second line.\n\nThe second one.\n\n## Next\n\nText",
  "Steps:\n\n1. one\n\n2. two\n\n   more of two\n\n3. three\n\nAfter the list.\n\n- a\n- b\n\n  - nested\n\n* other",
  "Code:\n\n```ts\nconst a = 1;\n\nconst b = 2;\n```\n\nDone.\n\n~~~~\n```\n\nstill code\n~~~~\n\nEnd",
  "- item\n\n  ```\n  inside\n\n  the item\n  ```\n\nAfter\n\n- ```\n  in a marker\n\n  more\n  ```\n\nTail",
  "> quoted\n\n> another quote\n\n> ```\n> code\n> ```\n\ntext",
  "> ```\n> never closed\n\ntext\n\n```\nreal code\n\nafter a blank\n```\n\nend",
  "- ```\n  never closed\n\ntext\n\n```\nreal code\n\nafter a blank\n```\n\nend",
  "| a | b |\n| - | - |\n| 1 | 2 |\n\nUnder the table\n\n---\n\nTitle\n===\n\n    indented code\n\n    goes on\n\nplain",
  "A [link][acme] to read.\n\nMore.\n\n[acme]: https://acme.test",
  "A note[^1].\n\nMore.\n\n[^1]: The footnote.",
  "> [acme]: https://acme.test\n\nSee [acme].",
  "Before\n\n<!--\n\nhidden\n\n-->\n\nAfter",
  "Before\n\n<div>\nraw\n</div>\n\nAfter",
  "Inline ```code``` here.\n\nAnd **bold\n\nnot** across.\r\n\r\n```\r\ncrlf\r\n\r\ncode\r\n```\r\n\r\nend",
  "1) first\n\ntext\n\n2) second\n\n10. ten\n\n- [ ] task\n- [x] done\n\nhttps://acme.test",
];

describe("blocks of a Markdown text", () => {
  test("read together as the whole text does, at every moment of a stream", () => {
    for (const answer of ANSWERS)
      for (let length = 0; length <= answer.length; length += 1) {
        const shown = answer.slice(0, length);
        expect(html(markdownBlocks(shown))).toBe(html([shown]));
      }
    // about a thousand renders: well under a second here, but slow on a loaded CI runner
  }, 30_000);

  test("a growing answer keeps the blocks above its tail", () => {
    const blocks = markdownBlocks("One.\n\n```\na\n\nb\n```\n\nTwo.\n\nThr");
    expect(blocks).toEqual(["One.\n", "```\na\n\nb\n```\n", "Two.\n", "Thr"]);
  });

  test("nothing is cut where a part reads across the text", () => {
    const text = "See [acme].\n\nMore.\n\n[acme]: https://acme.test";
    expect(markdownBlocks(text)).toEqual([text]);
  });
});
