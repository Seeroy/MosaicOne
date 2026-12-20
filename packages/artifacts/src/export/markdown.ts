import { marked, type MarkedToken, type Token, type Tokens } from "marked";
import type { Align, Block, ListItem, Run } from "./model.ts";

type Look = Omit<Run, "text">;

const PLAIN: Look = { bold: false, italic: false, strike: false, code: false, link: null };

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  laquo: "«",
  raquo: "»",
  hellip: "…",
  copy: "©",
};

// control characters and halves of surrogate pairs would leave a docx that Word refuses to open
// oxlint-disable-next-line no-control-regex
const UNPRINTABLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g;

const clean = (text: string): string => text.toWellFormed().replace(UNPRINTABLE, "");

const decode = (text: string): string =>
  text.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (whole, name: string) => {
    if (!name.startsWith("#")) return NAMED[name] ?? whole;
    const hex = name[1] === "x" || name[1] === "X";
    const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** only addresses a reader expects to open from a document */
const safeLink = (href: string): string | null =>
  /^(https?:|mailto:)/i.test(href.trim()) ? clean(href.trim()) : null;

const run = (text: string, look: Look): Run => ({ text: clean(text), ...look });

function runs(tokens: readonly Token[], look: Look): Run[] {
  return tokens.flatMap((token) => inline(token, look));
}

function inline(token: Tokens.Generic, look: Look): Run[] {
  const children = token.tokens ?? [];
  const text: string = typeof token["text"] === "string" ? token["text"] : token.raw;
  const href = typeof token["href"] === "string" ? safeLink(token["href"]) : null;
  switch (token.type) {
    case "strong":
      return runs(children, { ...look, bold: true });
    case "em":
      return runs(children, { ...look, italic: true });
    case "del":
      return runs(children, { ...look, strike: true });
    case "codespan":
      return [run(text, { ...look, code: true })];
    case "link":
      return runs(children, { ...look, link: href });
    // pictures are never fetched, their description stands in for them
    case "image":
      return [run(decode(text) || (href ?? ""), { ...look, link: href })];
    case "br":
      return [run("\n", look)];
    case "html":
      return /^<br\s*\/?>/i.test(token.raw) ? [run("\n", look)] : [];
    case "escape":
      return [run(text, look)];
    case "checkbox":
      return [];
    default:
      return children.length > 0
        ? runs(children, look)
        : // a single line break inside a paragraph is a space, as the screen shows it
          [run(decode(text).replaceAll("\n", " "), look)];
  }
}

function listItem(item: Tokens.ListItem): ListItem {
  return {
    checked: item.task ? item.checked === true : null,
    blocks: blocks(item.tokens.filter((token) => token.type !== "checkbox")),
  };
}

const alignOf = (value: string | null): Align =>
  value === "center" || value === "right" ? value : "left";

// the lexer without extensions yields only the tokens of marked, `Generic` is for extensions
const isMarked = (token: Token): token is MarkedToken => "type" in token;

function block(token: Token): Block[] {
  if (!isMarked(token)) return [];
  switch (token.type) {
    case "heading":
      return [{ type: "heading", level: token.depth, runs: runs(token.tokens, PLAIN) }];
    case "paragraph":
      return [{ type: "paragraph", runs: runs(token.tokens, PLAIN) }];
    case "text":
      return [{ type: "paragraph", runs: runs(token.tokens ?? [token], PLAIN) }];
    case "list":
      return [
        {
          type: "list",
          ordered: token.ordered,
          start: typeof token.start === "number" ? token.start : 1,
          items: token.items.map(listItem),
        },
      ];
    case "code":
      return [{ type: "code", text: clean(token.text).replaceAll("\t", "    ") }];
    case "blockquote":
      return [{ type: "quote", blocks: blocks(token.tokens) }];
    case "table":
      return [
        {
          type: "table",
          align: token.align.map(alignOf),
          header: token.header.map((cell) => runs(cell.tokens, PLAIN)),
          rows: token.rows.map((row) => row.map((cell) => runs(cell.tokens, PLAIN))),
        },
      ];
    case "hr":
      return [{ type: "rule" }];
    // raw HTML is left out, as on the screen
    default:
      return [];
  }
}

const blocks = (tokens: readonly Token[]): Block[] => tokens.flatMap(block);

/** The Markdown of a document as blocks both file formats are written from */
export const parseMarkdown = (text: string): Block[] =>
  blocks(marked.lexer(text, { gfm: true, async: false }));
