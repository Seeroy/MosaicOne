import { fieldText } from "./form.ts";
import type { Action, ButtonNode, Tone, UiNode } from "./node-types.ts";

/** A button under a Rich Message: an action the bot keeps under a short token, or a Mini App screen */
export type KeyboardButton =
  | { kind: "action"; label: string; action: Action }
  | { kind: "webapp"; label: string; path: string };

export interface RichMessage {
  markdown: string;
  keyboard: KeyboardButton[][];
}

const DOTS: Record<Tone, string> = {
  up: "🟢",
  deg: "🟠",
  down: "🔴",
  mnt: "🔵",
  acc: "🟡",
  mut: "⚪",
};

const BARS = "▁▂▃▄▅▆▇█";
const BUTTONS_PER_ROW = 3;
const ROW_BUTTON_TITLE = 18;

const sparkline = (values: readonly number[]): string => {
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  return values
    .map((value) => BARS[span === 0 ? 0 : Math.round(((value - low) / span) * (BARS.length - 1))])
    .join("");
};

const cell = (value: string): string => value.replaceAll("|", "\\|").replaceAll("\n", " ");

const truncate = (value: string, max: number): string =>
  value.length <= max ? value : `${value.slice(0, max - 3).trimEnd()}...`;

const button = (node: ButtonNode, label: string = node.label): KeyboardButton => ({
  kind: "action",
  label,
  action: node.action,
});

const chunk = <T>(items: readonly T[], size: number): T[][] => {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
};

interface Out {
  blocks: string[];
  keyboard: KeyboardButton[][];
}

function walk(node: UiNode, out: Out): void {
  switch (node.type) {
    case "card":
      out.blocks.push(`**${node.title}**${node.sub ? `\n_${node.sub}_` : ""}`);
      for (const child of node.children ?? []) walk(child, out);
      if (node.actions && node.actions.length > 0)
        out.keyboard.push(
          ...chunk(
            node.actions.map((action) => button(action)),
            BUTTONS_PER_ROW,
          ),
        );
      if (node.footer) walk(node.footer, out);
      return;
    case "section":
      out.blocks.push(`**${node.title}**`);
      for (const child of node.children ?? []) walk(child, out);
      return;
    case "stat": {
      const trend = node.trend ? ` ${DOTS[node.trend.tone]} ${node.trend.text}` : "";
      const line = `**${node.value}** ${node.label}${trend}`;
      out.blocks.push(
        node.spark && node.spark.length > 1 ? `${line}\n${sparkline(node.spark)}` : line,
      );
      return;
    }
    case "list":
      out.blocks.push(node.items.map(rowLine).join("\n"));
      for (const row of node.items) {
        if (!row.actions || row.actions.length === 0) continue;
        // a button names its row, otherwise "Done" under a list of six would be ambiguous
        out.keyboard.push(
          row.actions.map((action) =>
            button(action, `${action.label} · ${truncate(row.title, ROW_BUTTON_TITLE)}`),
          ),
        );
      }
      return;
    case "row":
      out.blocks.push(rowLine(node));
      if (node.actions && node.actions.length > 0)
        out.keyboard.push(node.actions.map((action) => button(action)));
      return;
    case "table": {
      const header = `| ${node.columns.map(cell).join(" | ")} |`;
      const rule = `| ${node.columns.map(() => "---").join(" | ")} |`;
      const body = node.rows.map((row) => `| ${row.map(cell).join(" | ")} |`);
      out.blocks.push([header, rule, ...body].join("\n"));
      return;
    }
    case "kv":
      out.blocks.push(
        [
          "|  |  |",
          "| --- | --- |",
          ...node.items.map((item) => `| ${cell(item.label)} | ${cell(item.value)} |`),
        ].join("\n"),
      );
      return;
    case "chart":
      // a chart is a picture in rich messages; with no renderer for it the block is left out, not faked
      return;
    case "meter":
      out.blocks.push(`${node.label ? `${node.label}: ` : ""}${node.value} / ${node.max}`);
      return;
    case "badge":
      out.blocks.push(`${DOTS[node.tone]} ${node.text}`);
      return;
    case "text":
      out.blocks.push(node.text);
      return;
    case "button":
      out.keyboard.push([button(node)]);
      return;
    case "link":
      out.keyboard.push([{ kind: "webapp", label: node.label, path: node.to }]);
      return;
    case "empty":
      out.blocks.push(node.text ? `${node.title}\n${node.text}` : node.title);
      return;
    case "divider":
      out.blocks.push("");
      return;
    case "form":
      // the step-by-step form of the bot is not built: the values are shown, filling them is a matter of the web
      out.blocks.push(
        [
          ...(node.title ? [`**${node.title}**`] : []),
          ...node.fields.map((field) => `- ${field.label}: ${fieldText(field.value)}`),
        ].join("\n"),
      );
      return;
    case "page":
      out.blocks.push(`**${node.title}**${node.sub ? `\n_${node.sub}_` : ""}`);
      for (const child of node.children ?? []) walk(child, out);
      if (node.actions && node.actions.length > 0)
        out.keyboard.push(
          ...chunk(
            node.actions.map((action) => button(action)),
            BUTTONS_PER_ROW,
          ),
        );
      return;
    case "tabs":
      for (const tab of node.tabs) {
        out.blocks.push(`**${tab.label}**`);
        for (const child of tab.children) walk(child, out);
      }
      return;
    case "board":
      for (const column of node.columns) {
        out.blocks.push(`**${column.title}**`);
        walk({ type: "list", items: column.items }, out);
      }
      return;
    case "calendar":
      out.blocks.push(
        [`**${node.month}**`, ...node.items.map((item) => `- ${item.date} ${item.title}`)].join(
          "\n",
        ),
      );
      return;
    case "split":
      walk(node.main, out);
      walk(node.side, out);
      return;
    case "timeline":
      out.blocks.push(
        node.items
          .map((item) => {
            const time = `${item.start}${item.end ? `-${item.end}` : ""}`;
            const title = item.status === "done" ? `~~${item.title}~~` : item.title;
            return `- ${item.status === "overdue" ? `${DOTS.down} ` : ""}${time} ${title}`;
          })
          .join("\n"),
      );
      for (const item of node.items) {
        if (!item.action || item.status === "done") continue;
        out.keyboard.push([
          { kind: "action", label: truncate(item.title, ROW_BUTTON_TITLE), action: item.action },
        ]);
      }
      return;
    default:
      node satisfies never;
  }
}

function rowLine(row: Extract<UiNode, { type: "row" }>): string {
  const dot = row.tone ? `${DOTS[row.tone]} ` : "";
  const badges = (row.badges ?? []).map((badge) => `${DOTS[badge.tone]} ${badge.text}`);
  const tail = [row.meta, ...badges].filter((part) => part !== undefined && part !== "");
  // only an address makes a link in a message: an in-app path means nothing to Telegram
  const title =
    row.to !== undefined && /^https?:\/\/[^\s)]+$/.test(row.to)
      ? `[${row.title.replaceAll(/[[\]]/g, "")}](${row.to})`
      : row.title;
  const note = row.note === undefined ? "" : `\n  ${row.note}`;
  return `- ${dot}${title}${tail.length > 0 ? ` · ${tail.join(" · ")}` : ""}${note}`;
}

/** Markdown with tables plus the inline keyboard of every button and link in the tree */
export function renderRich(node: UiNode): RichMessage {
  const out: Out = { blocks: [], keyboard: [] };
  walk(node, out);
  return { markdown: out.blocks.join("\n\n").trim(), keyboard: out.keyboard };
}
