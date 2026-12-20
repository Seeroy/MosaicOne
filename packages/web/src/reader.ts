import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import TurndownService from "turndown";
import { WebError } from "./errors.ts";

/** Shorter than this after cleaning means the page is empty without JavaScript or is a wall */
const MIN_CHARS = 120;

export interface Article {
  title: string;
  byline?: string;
  markdown: string;
}

function turndownFor(baseUrl: string): TurndownService {
  const service = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "*",
  });
  // pictures and embeds carry no text for the model
  service.addRule("no-media", {
    filter: ["img", "picture", "figure", "video", "audio", "iframe", "svg", "canvas"],
    replacement: () => "",
  });
  service.addRule("absolute-links", {
    filter: "a",
    replacement: (content, node) => {
      const href = "getAttribute" in node ? node.getAttribute("href") : null;
      if (!href || content.trim() === "") return content;
      try {
        const url = new URL(href, baseUrl);
        // `javascript:` and the like are not links the owner can follow
        if (url.protocol !== "http:" && url.protocol !== "https:") return content;
        return `[${content.trim()}](${url.href})`;
      } catch {
        return content;
      }
    },
  });
  return service;
}

const tidy = (markdown: string): string =>
  markdown
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** HTML to the main text as Markdown; throws `empty` when nothing readable is left */
export function readArticle(html: string, pageUrl: string): Article {
  const { document } = parseHTML(html);
  // scripts and styles never reach the model, even when Readability keeps a block around them
  for (const node of document.querySelectorAll("script, style, noscript, template")) node.remove();
  const title = document.title.trim();
  const parsed = new Readability(document).parse();
  const body = parsed?.content ?? document.body?.innerHTML ?? "";
  const markdown = tidy(turndownFor(pageUrl).turndown(body));
  if (markdown.length < MIN_CHARS) {
    throw new WebError("empty", "The page has no readable text, it may need JavaScript");
  }
  const byline = parsed?.byline?.trim();
  return {
    title: parsed?.title?.trim() || title || pageUrl,
    ...(byline && { byline }),
    markdown,
  };
}

/** Cuts at a paragraph boundary when one is near, so a sentence is not left in the middle */
export function cutToBudget(
  markdown: string,
  maxChars: number,
): { text: string; truncated: boolean } {
  if (markdown.length <= maxChars) return { text: markdown, truncated: false };
  const head = markdown.slice(0, maxChars);
  const boundary = head.lastIndexOf("\n\n");
  const text = boundary > maxChars * 0.6 ? head.slice(0, boundary) : head;
  return { text: text.trimEnd(), truncated: true };
}
