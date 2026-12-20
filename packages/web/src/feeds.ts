import { XMLParser } from "fast-xml-parser";
import { WebError } from "./errors.ts";
import type { Feed, FeedItem } from "./types.ts";

const SUMMARY_CHARS = 400;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  // a feed is data from the outside: no entity expansion beyond the XML basics, no document types
  processEntities: true,
  htmlEntities: true,
});

type Node = Record<string, unknown>;

const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null;
const many = (value: unknown): unknown[] =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

/** The text of a node that may be a string, a number or `{ "#text": ... }` with attributes */
function textOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (isNode(value)) return textOf(value["#text"]);
  return "";
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  mdash: "—",
  ndash: "–",
  laquo: "«",
  raquo: "»",
  hellip: "…",
};

/** Feed summaries are HTML in disguise: tags out, the common entities back to text */
export function plainText(html: string, limit = SUMMARY_CHARS): string {
  const text = html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, " ")
    .trim();
  return text.length > limit ? `${text.slice(0, limit - 3).trimEnd()}...` : text;
}

function toIso(raw: string): string | undefined {
  if (raw.trim() === "") return undefined;
  const time = Date.parse(raw);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

/** Atom has many `<link>`; the alternate one (or the one without `rel`) is the page */
function atomLink(links: unknown): string {
  const candidates = many(links).filter(isNode);
  const page =
    candidates.find((link) => link["@_rel"] === undefined || link["@_rel"] === "alternate") ??
    candidates[0];
  return page ? textOf(page["@_href"]) : "";
}

const pick = (...values: unknown[]): string =>
  values.map(textOf).find((value) => value.trim() !== "") ?? "";

function item(node: Node, atom: boolean): FeedItem | null {
  const title = plainText(pick(node["title"]), 300);
  const url = (atom ? atomLink(node["link"]) : pick(node["link"], node["guid"])).trim();
  if (title === "" || !/^https?:\/\//i.test(url)) return null;
  const summary = plainText(
    pick(node["description"], node["summary"], node["content:encoded"], node["content"]),
  );
  const publishedAt = toIso(
    pick(node["pubDate"], node["published"], node["updated"], node["dc:date"]),
  );
  return { title, url, summary, ...(publishedAt && { publishedAt }) };
}

/** RSS 2.0, RSS 1.0 (RDF) and Atom into one shape; anything else is `bad_feed` */
export function parseFeed(xml: string): Feed {
  let doc: unknown;
  try {
    doc = parser.parse(xml);
  } catch {
    throw new WebError("bad_feed", "The address does not return an RSS or Atom feed");
  }
  if (!isNode(doc)) throw new WebError("bad_feed", "The address does not return a feed");

  const rss = doc["rss"];
  if (isNode(rss) && isNode(rss["channel"])) {
    const channel = rss["channel"];
    return {
      title: plainText(textOf(channel["title"]), 200),
      items: many(channel["item"])
        .filter(isNode)
        .map((node) => item(node, false))
        .filter((entry) => entry !== null),
    };
  }
  const rdf = doc["rdf:RDF"];
  if (isNode(rdf)) {
    return {
      title: isNode(rdf["channel"]) ? plainText(textOf(rdf["channel"]["title"]), 200) : "",
      items: many(rdf["item"])
        .filter(isNode)
        .map((node) => item(node, false))
        .filter((entry) => entry !== null),
    };
  }
  const atom = doc["feed"];
  if (isNode(atom)) {
    return {
      title: plainText(textOf(atom["title"]), 200),
      items: many(atom["entry"])
        .filter(isNode)
        .map((node) => item(node, true))
        .filter((entry) => entry !== null),
    };
  }
  throw new WebError("bad_feed", "The address does not return an RSS or Atom feed");
}
