/** texts go as plain strings so nothing in the owner's data is read as markup */
import { fieldText, renderRich, type RowNode, type Tone, type UiNode } from "@mosaic/renderer";
import type { InputRichBlock, RichBlockTableCell, RichText } from "grammy/types";

/** Telegram refuses a table wider than this */
const MAX_COLUMNS = 20;
/** a message holds 500 blocks, rows and items count; a longer list is cut and says how much is left */
const MAX_ITEMS = 60;

const DOTS: Record<Tone, string> = {
  up: "🟢",
  deg: "🟠",
  down: "🔴",
  mnt: "🔵",
  acc: "🟡",
  mut: "⚪",
};

export const paragraph = (text: RichText): InputRichBlock => ({ type: "paragraph", text });

export const bold = (text: RichText): RichText => ({ type: "bold", text });

export const heading = (text: RichText, size: 4 | 5 = 4): InputRichBlock => ({
  type: "heading",
  text,
  size,
});

const italic = (text: RichText): RichText => ({ type: "italic", text });

export function listBlock(items: readonly RichText[]): InputRichBlock[] {
  if (items.length === 0) return [];
  const shown = items.slice(0, MAX_ITEMS);
  const rest = items.length - shown.length;
  return [
    { type: "list", items: shown.map((text) => ({ blocks: [paragraph(text)] })) },
    ...(rest > 0 ? [paragraph(`+${rest}`)] : []),
  ];
}

const cellOf = (text: string, header: boolean): RichBlockTableCell => ({
  text,
  align: "left",
  valign: "top",
  ...(header && { is_header: true as const }),
});

function tableBlock(
  columns: readonly string[],
  rows: ReadonlyArray<readonly string[]>,
): InputRichBlock[] {
  if (columns.length > MAX_COLUMNS) return listBlock(rows.map((row) => row.join(" · ")));
  const shown = rows.slice(0, MAX_ITEMS);
  const rest = rows.length - shown.length;
  return [
    {
      type: "table",
      cells: [
        columns.map((column) => cellOf(column, true)),
        ...shown.map((row) => row.map((value) => cellOf(value, false))),
      ],
      is_bordered: true,
      is_striped: true,
    },
    ...(rest > 0 ? [paragraph(`+${rest}`)] : []),
  ];
}

/** two columns without a header: what a confirmation card says field by field */
function factsBlock(items: ReadonlyArray<{ label: string; value: string }>): InputRichBlock[] {
  if (items.length === 0) return [];
  return [
    {
      type: "table",
      cells: items
        .slice(0, MAX_ITEMS)
        .map((item) => [cellOf(item.label, true), cellOf(item.value, false)]),
      is_compact: true,
    },
  ];
}

function rowText(row: RowNode): RichText {
  const dot = row.tone ? `${DOTS[row.tone]} ` : "";
  const badges = (row.badges ?? []).map((badge) => `${DOTS[badge.tone]} ${badge.text}`);
  const tail = [row.meta, ...badges].filter((part) => part !== undefined && part !== "");
  // only an address makes a link in a message: an in-app path means nothing to Telegram
  const title: RichText =
    row.to !== undefined && /^https?:\/\/\S+$/.test(row.to)
      ? { type: "url", text: row.title, url: row.to }
      : row.title;
  return [
    dot,
    title,
    tail.length > 0 ? ` · ${tail.join(" · ")}` : "",
    row.note === undefined ? "" : `\n${row.note}`,
  ];
}

const titled = (title: string, sub: string | undefined): InputRichBlock[] => [
  heading(title),
  ...(sub ? [paragraph(italic(sub))] : []),
];

export function renderBlocks(node: UiNode): InputRichBlock[] {
  const all = (children: readonly UiNode[] | undefined): InputRichBlock[] =>
    (children ?? []).flatMap(renderBlocks);
  switch (node.type) {
    case "card":
      return [
        ...titled(node.title, node.sub),
        ...all(node.children),
        ...(node.footer ? renderBlocks(node.footer) : []),
      ];
    case "page":
      return [...titled(node.title, node.sub), ...all(node.children)];
    case "section":
      return [heading(node.title, 5), ...all(node.children)];
    case "stat":
      return [
        paragraph([
          bold(node.value),
          ` ${node.label}`,
          node.trend ? ` ${DOTS[node.trend.tone]} ${node.trend.text}` : "",
        ]),
      ];
    case "list":
      return listBlock(node.items.map(rowText));
    case "row":
      return listBlock([rowText(node)]);
    case "table":
      return tableBlock(node.columns, node.rows);
    case "kv":
      return factsBlock(node.items);
    case "meter":
      return [paragraph(`${node.label ? `${node.label}: ` : ""}${node.value} / ${node.max}`)];
    case "badge":
      return [paragraph(`${DOTS[node.tone]} ${node.text}`)];
    case "text":
      return node.text === "" ? [] : [paragraph(node.text)];
    case "empty":
      return [paragraph(node.title), ...(node.text ? [paragraph(italic(node.text))] : [])];
    case "divider":
      return [{ type: "divider" }];
    case "form":
      return [
        ...(node.title ? [heading(node.title, 5)] : []),
        ...factsBlock(
          node.fields.map((field) => ({ label: field.label, value: fieldText(field.value) })),
        ),
      ];
    case "tabs":
      return node.tabs.flatMap((tab) => [heading(tab.label, 5), ...all(tab.children)]);
    case "board":
      return node.columns.flatMap((column) => [
        heading(column.title, 5),
        ...listBlock(column.items.map(rowText)),
      ]);
    case "calendar":
      return [
        heading(node.month, 5),
        ...factsBlock(node.items.map((item) => ({ label: item.date, value: item.title }))),
      ];
    case "split":
      return [...renderBlocks(node.main), ...renderBlocks(node.side)];
    case "timeline":
      return listBlock(
        node.items.map((item) => {
          const time = `${item.start}${item.end ? `-${item.end}` : ""} `;
          const title: RichText =
            item.status === "done" ? { type: "strikethrough", text: item.title } : item.title;
          return [item.status === "overdue" ? `${DOTS.down} ` : "", time, title];
        }),
      );
    // a chart is a picture, buttons and links are in the keyboard
    case "chart":
    case "button":
    case "link":
      return [];
    default:
      return node satisfies never;
  }
}

/** What goes out as a rich message, with the markdown shown instead when Telegram refuses the blocks */
export interface RichContent {
  blocks: InputRichBlock[];
  markdown: string;
}

export const contentOf = (node: UiNode): RichContent => ({
  blocks: renderBlocks(node),
  markdown: renderRich(node).markdown,
});
