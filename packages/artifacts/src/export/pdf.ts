// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient module cannot be imported
/// <reference path="./pdfmake.d.ts" />
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import pdfmake, { type Content, type TableLayout } from "pdfmake";
import type { Block, ListItem, Run } from "./model.ts";

// DejaVu has Cyrillic, arrows and ballot boxes, in a proportional and a mono face
const FONTS = join(
  dirname(createRequire(import.meta.url).resolve("dejavu-fonts-ttf/package.json")),
  "ttf",
);
const face = (name: string): string => join(FONTS, `${name}.ttf`);

pdfmake.setFonts({
  Sans: {
    normal: face("DejaVuSans"),
    bold: face("DejaVuSans-Bold"),
    italics: face("DejaVuSans-Oblique"),
    bolditalics: face("DejaVuSans-BoldOblique"),
  },
  Mono: {
    normal: face("DejaVuSansMono"),
    bold: face("DejaVuSansMono-Bold"),
    italics: face("DejaVuSansMono-Oblique"),
    bolditalics: face("DejaVuSansMono-BoldOblique"),
  },
});
// a document loads nothing: no address, and no file besides the fonts
pdfmake.setUrlAccessPolicy(() => false);
pdfmake.setLocalAccessPolicy((path) => path.startsWith(FONTS));

const FILL = "#f2f1ec";
const LINE = "#c9c5ba";
const LINK = "#9a5800";
const HEADING_SIZES = [19, 16, 13.5, 12, 11, 11];

// the fonts have no colour emoji, an empty box in their place reads as a broken file
const EMOJI = /[\u{1f000}-\u{1faff}]|\u{fe0f}|\u{200d}|\u{20e3}/gu;

// the layout takes minutes over one endless word, a zero-width break every so often keeps it quick
const ENDLESS = /\S{80}(?=\S)/g;

const printable = (text: string): string => text.replace(EMOJI, "").replace(ENDLESS, "$&\u200b");

const inline = (runs: readonly Run[]): Content =>
  runs.map((run) => ({
    text: printable(run.text),
    // a false here would switch off the bold of a heading around it
    ...(run.bold && { bold: true }),
    ...(run.italic && { italics: true }),
    ...(run.strike && { decoration: "lineThrough" as const }),
    ...(run.code && { font: "Mono", background: FILL }),
    ...(run.link !== null && { link: run.link, color: LINK, decoration: "underline" as const }),
  }));

const GRID: TableLayout = {
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
  hLineColor: () => LINE,
  vLineColor: () => LINE,
  fillColor: (row) => (row === 0 ? FILL : null),
};

const PANEL: TableLayout = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  fillColor: () => FILL,
  paddingLeft: () => 8,
  paddingRight: () => 8,
  paddingTop: () => 6,
  paddingBottom: () => 6,
};

const BAR: TableLayout = {
  hLineWidth: () => 0,
  vLineWidth: (index) => (index === 0 ? 2 : 0),
  vLineColor: () => LINE,
  paddingLeft: () => 10,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

const GAP: [number, number, number, number] = [0, 0, 0, 7];

const box = (cell: Content, layout: TableLayout): Content => ({
  table: { widths: ["*"], body: [[cell]] },
  layout,
  margin: GAP,
});

function item(entry: ListItem): Content {
  const [first, ...rest] = entry.blocks;
  if (entry.checked === null) return { stack: entry.blocks.map(content) };
  const mark = entry.checked ? "☒ " : "☐ ";
  const lead = first?.type === "paragraph" ? first.runs : [];
  return {
    stack: [
      { text: [mark, { text: inline(lead) }], margin: [0, 0, 0, 3] },
      ...(first?.type === "paragraph" ? rest : entry.blocks).map(content),
    ],
    listType: "none",
  };
}

function content(block: Block): Content {
  switch (block.type) {
    case "heading":
      return {
        text: inline(block.runs),
        fontSize: HEADING_SIZES[block.level - 1] ?? 11,
        bold: true,
        margin: [0, 8, 0, 6],
        headlineLevel: block.level,
      };
    case "paragraph":
      return { text: inline(block.runs), margin: GAP };
    case "code":
      return box(
        { text: printable(block.text), font: "Mono", fontSize: 8.5, preserveLeadingSpaces: true },
        PANEL,
      );
    case "quote":
      return box({ stack: block.blocks.map(content), color: "#5f5b52" }, BAR);
    case "list":
      return block.ordered
        ? { ol: block.items.map(item), start: block.start, margin: GAP }
        : { ul: block.items.map(item), margin: GAP };
    case "table": {
      const columns = block.header.length;
      return {
        table: {
          headerRows: 1,
          widths: Array.from({ length: columns }, () => "*"),
          body: [block.header, ...block.rows].map((row, index) =>
            Array.from({ length: columns }, (_, column) => ({
              text: inline(row[column] ?? []),
              alignment: block.align[column] ?? "left",
              bold: index === 0,
              fontSize: 9,
            })),
          ),
        },
        layout: GRID,
        margin: GAP,
      };
    }
    case "rule":
      return {
        canvas: [{ type: "line", x1: 0, y1: 0, x2: 483, y2: 0, lineWidth: 0.5, lineColor: LINE }],
        margin: [0, 4, 0, 11],
      };
    default:
      return block satisfies never;
  }
}

/** An A4 file with its fonts inside */
export async function toPdf(blocks: readonly Block[], title: string): Promise<Uint8Array> {
  const document = pdfmake.createPdf({
    info: { title, creator: "MosaicOne" },
    pageSize: "A4",
    pageMargins: [56, 56, 56, 56],
    defaultStyle: { font: "Sans", fontSize: 10, lineHeight: 1.2 },
    content: blocks.map(content),
    footer: (page, pages) =>
      pages > 1
        ? { text: `${page} / ${pages}`, alignment: "center", fontSize: 8, color: "#6f695e" }
        : "",
  });
  return new Uint8Array(await document.getBuffer());
}
