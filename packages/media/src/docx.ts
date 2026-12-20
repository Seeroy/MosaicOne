import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { text, unpack, unreadable } from "./office-archive.ts";

const ordered = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: false,
  // the `#text` of a run must stay a string: "007" is not 7
  parseTagValue: false,
  processEntities: true,
});

type OrderedNode = Record<string, unknown>;
const OrderedNodes: z.ZodType<OrderedNode[]> = z.array(z.record(z.string(), z.unknown()));

const childrenOf = (node: OrderedNode, tag: string): OrderedNode[] => {
  const parsed = OrderedNodes.safeParse(node[tag]);
  return parsed.success ? parsed.data : [];
};

const tagOf = (node: OrderedNode): string | undefined =>
  Object.keys(node).find((key) => key !== ":@");

const attrOf = (node: OrderedNode, name: string): string | undefined => {
  const attrs = z.record(z.string(), z.unknown()).safeParse(node[":@"]);
  const value = attrs.success ? attrs.data[`@_${name}`] : undefined;
  return typeof value === "string" ? value : undefined;
};

/** All the text under a node: runs, tabs and line breaks, in order */
function textOf(nodes: readonly OrderedNode[]): string {
  let out = "";
  for (const node of nodes) {
    const tag = tagOf(node);
    if (tag === undefined) continue;
    if (tag === "#text") out += typeof node[tag] === "string" ? node[tag] : "";
    else if (tag === "w:tab") out += "\t";
    else if (tag === "w:br") out += "\n";
    else if (tag === "w:instrText" || tag === "w:pPr" || tag === "w:rPr") continue;
    else out += textOf(childrenOf(node, tag));
  }
  return out;
}

function paragraphMarkdown(paragraph: readonly OrderedNode[]): string {
  const properties = paragraph.find((node) => tagOf(node) === "w:pPr");
  const inner = properties ? childrenOf(properties, "w:pPr") : [];
  const style = attrOf(inner.find((node) => tagOf(node) === "w:pStyle") ?? {}, "w:val") ?? "";
  const listed = inner.some((node) => tagOf(node) === "w:numPr");
  const content = textOf(paragraph).trim();
  if (content === "") return "";
  const heading =
    /^(?:Heading|Заголовок)\s*(\d)$/i.exec(style) ?? (style === "Title" ? ["", "1"] : null);
  if (heading) return `${"#".repeat(Math.min(Number(heading[1]), 6))} ${content}`;
  return listed ? `- ${content}` : content;
}

function tableMarkdown(table: readonly OrderedNode[]): string {
  const rows = table
    .filter((node) => tagOf(node) === "w:tr")
    .map((row) =>
      childrenOf(row, "w:tr")
        .filter((node) => tagOf(node) === "w:tc")
        .map((tc) =>
          childrenOf(tc, "w:tc")
            .filter((node) => tagOf(node) === "w:p")
            .map((p) => textOf(childrenOf(p, "w:p")).trim())
            .join(" "),
        ),
    );
  if (rows.length === 0) return "";
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const line = (row: string[]): string =>
    `| ${Array.from({ length: width }, (_, i) => (row[i] ?? "").replaceAll("|", "\\|")).join(" | ")} |`;
  const [head = [], ...body] = rows;
  return [
    line(head),
    `| ${Array.from({ length: width }, () => "---").join(" | ")} |`,
    ...body.map(line),
  ].join("\n");
}

/** Text, headings, lists and tables of a .docx as Markdown */
export function docxToMarkdown(bytes: Uint8Array): string {
  const files = unpack(bytes, (name) => name === "word/document.xml");
  const xml = files["word/document.xml"];
  if (!xml) throw unreadable(new Error("no word/document.xml"));
  let tree: unknown;
  try {
    tree = ordered.parse(text(xml));
  } catch (error: unknown) {
    throw unreadable(error);
  }
  const root = OrderedNodes.parse(tree).find((node) => tagOf(node) === "w:document");
  const body = root
    ? childrenOf(root, "w:document").find((node) => tagOf(node) === "w:body")
    : undefined;
  if (!body) throw unreadable(new Error("no body"));
  const blocks: string[] = [];
  for (const node of childrenOf(body, "w:body")) {
    const tag = tagOf(node);
    if (tag === "w:p") blocks.push(paragraphMarkdown(childrenOf(node, "w:p")));
    else if (tag === "w:tbl") blocks.push(tableMarkdown(childrenOf(node, "w:tbl")));
  }
  return blocks.filter((block) => block !== "").join("\n\n");
}
