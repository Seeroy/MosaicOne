import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  type ILevelsOptions,
  LevelFormat,
  Packer,
  Paragraph,
  type ParagraphChild,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { Align, Block, ListItem, Run } from "./model.ts";

const FONT = "Calibri";
const MONO = "Consolas";
const FILL = "F2F1EC";
const LINE = "C9C5BA";
const MAX_LEVEL = 8;
const STEP = 720;

const HEADINGS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
] as const;

const ALIGN = {
  left: AlignmentType.LEFT,
  center: AlignmentType.CENTER,
  right: AlignmentType.RIGHT,
} as const satisfies Record<Align, unknown>;

interface Place {
  /** how deep inside lists */
  level: number;
  /** left indent of a quote, in twentieths of a point */
  indent: number;
  quoted: boolean;
}

const TOP: Place = { level: 0, indent: 0, quoted: false };

function textRuns(run: Run, bold: boolean): TextRun[] {
  return run.text.split("\n").map(
    (line, index) =>
      new TextRun({
        text: line,
        bold: bold || run.bold,
        italics: run.italic,
        strike: run.strike,
        ...(index > 0 && { break: 1 }),
        ...(run.code && { font: MONO, shading: { type: ShadingType.CLEAR, fill: FILL } }),
        ...(run.link !== null && { style: "Hyperlink" }),
      }),
  );
}

const children = (runs: readonly Run[], bold = false): ParagraphChild[] =>
  runs.flatMap((run): ParagraphChild[] =>
    run.link === null
      ? textRuns(run, bold)
      : [new ExternalHyperlink({ link: run.link, children: textRuns(run, bold) })],
  );

const quoteLook = (place: Place) => ({
  ...(place.indent > 0 && { indent: { left: place.indent } }),
  ...(place.quoted && {
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: LINE, space: 8 } },
  }),
});

function numberingLevels(start: number): ILevelsOptions[] {
  return Array.from({ length: MAX_LEVEL + 1 }, (_, level) => ({
    level,
    start,
    format: LevelFormat.DECIMAL,
    text: `%${level + 1}.`,
    alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: STEP * (level + 1), hanging: 360 } } },
  }));
}

class DocxWriter {
  /** each numbered list counts on its own */
  readonly numbering: { reference: string; levels: ILevelsOptions[] }[] = [];

  blocks(list: readonly Block[], place: Place): (Paragraph | Table)[] {
    return list.flatMap((block) => this.block(block, place));
  }

  private block(block: Block, place: Place): (Paragraph | Table)[] {
    switch (block.type) {
      case "heading":
        return [
          new Paragraph({
            heading: HEADINGS[block.level - 1] ?? HeadingLevel.HEADING_6,
            children: children(block.runs),
            ...quoteLook(place),
          }),
        ];
      case "paragraph":
        return [new Paragraph({ children: children(block.runs), ...quoteLook(place) })];
      case "code":
        return [
          new Paragraph({
            style: "Code",
            children: block.text
              .split("\n")
              .map((line, index) => new TextRun({ text: line, ...(index > 0 && { break: 1 }) })),
            ...quoteLook(place),
          }),
        ];
      case "quote":
        return this.blocks(block.blocks, { ...place, indent: place.indent + 360, quoted: true });
      case "list":
        return this.list(block.ordered, block.start, block.items, place);
      case "table":
        return [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [block.header, ...block.rows].map(
              (row, index) =>
                new TableRow({
                  tableHeader: index === 0,
                  children: row.map(
                    (cell, column) =>
                      new TableCell({
                        margins: { top: 60, bottom: 60, left: 100, right: 100 },
                        ...(index === 0 && { shading: { type: ShadingType.CLEAR, fill: FILL } }),
                        children: [
                          new Paragraph({
                            alignment: ALIGN[block.align[column] ?? "left"],
                            spacing: { after: 0 },
                            children: children(cell, index === 0),
                          }),
                        ],
                      }),
                  ),
                }),
            ),
          }),
          // Word glues two tables that touch
          new Paragraph({}),
        ];
      case "rule":
        return [
          new Paragraph({
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: LINE, space: 1 } },
          }),
        ];
      default:
        return block satisfies never;
    }
  }

  private list(
    ordered: boolean,
    start: number,
    items: readonly ListItem[],
    place: Place,
  ): (Paragraph | Table)[] {
    const level = Math.min(place.level, MAX_LEVEL);
    const reference = `list-${this.numbering.length}`;
    if (ordered) this.numbering.push({ reference, levels: numberingLevels(start) });
    const indent = place.indent + STEP * (level + 1);
    return items.flatMap((item) => {
      const [first, ...rest] = item.blocks;
      const lead = first?.type === "paragraph" ? first.runs : [];
      const box = item.checked === null ? [] : [new TextRun(item.checked ? "☒ " : "☐ ")];
      const marker =
        item.checked !== null
          ? { indent: { left: indent, hanging: 360 } }
          : ordered
            ? { numbering: { reference, level } }
            : { bullet: { level } };
      return [
        new Paragraph({ ...marker, children: [...box, ...children(lead)] }),
        ...this.blocks(first?.type === "paragraph" ? rest : item.blocks, {
          ...place,
          level: place.level + 1,
          indent,
        }),
      ];
    });
  }
}

const heading = (size: number) => ({
  run: { size, bold: true, color: "1C1A15", font: FONT },
  paragraph: { spacing: { before: 240, after: 120 }, keepNext: true },
});

/** A Word file; the fonts are the ones Word has, with Cyrillic */
export async function toDocx(blocks: readonly Block[], title: string): Promise<Uint8Array> {
  const writer = new DocxWriter();
  const body = writer.blocks(blocks, TOP);
  const document = new Document({
    title,
    creator: "MosaicOne",
    styles: {
      default: {
        document: { run: { font: FONT, size: 22 }, paragraph: { spacing: { after: 120 } } },
        heading1: heading(36),
        heading2: heading(30),
        heading3: heading(26),
        heading4: heading(24),
        heading5: heading(22),
        heading6: heading(22),
      },
      paragraphStyles: [
        {
          id: "Code",
          name: "Code",
          basedOn: "Normal",
          run: { font: MONO, size: 19 },
          paragraph: { shading: { type: ShadingType.CLEAR, fill: FILL } },
        },
      ],
    },
    numbering: { config: writer.numbering },
    sections: [{ children: body }],
  });
  return new Uint8Array(await Packer.toBuffer(document));
}
