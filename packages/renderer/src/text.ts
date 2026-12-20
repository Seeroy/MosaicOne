import { fieldText } from "./form.ts";
import type { UiNode } from "./node-types.ts";

const MARKDOWN_MARKS = /[*_`]/g;

const spark = (values: readonly number[]): string => {
  if (values.length === 0) return "";
  return `min ${Math.min(...values)}, max ${Math.max(...values)}, ${values.at(-1)}`;
};

function lines(node: UiNode): string[] {
  switch (node.type) {
    case "card":
      return [
        node.title,
        ...(node.sub ? [node.sub] : []),
        ...(node.children ?? []).flatMap(lines),
        ...(node.footer ? lines(node.footer) : []),
      ];
    case "section":
      return [node.title, ...(node.children ?? []).flatMap(lines)];
    case "stat":
      return [`${node.label}: ${node.value}${node.trend ? ` (${node.trend.text})` : ""}`];
    case "list":
      return node.items.flatMap(lines);
    case "row": {
      const badges = (node.badges ?? []).map((badge) => badge.text);
      const tail = [node.meta, ...badges].filter((part) => part !== undefined && part !== "");
      return [
        `• ${node.title}${tail.length > 0 ? ` (${tail.join(", ")})` : ""}`,
        ...(node.note ? [`  ${node.note}`] : []),
        ...(node.to ? [`  ${node.to}`] : []),
      ];
    }
    case "table":
      return [node.columns, ...node.rows].map((row) => row.join(" · "));
    case "kv":
      return node.items.map((item) => `${item.label}: ${item.value}`);
    case "chart":
      return [node.label ? `${node.label}: ${spark(node.values)}` : spark(node.values)];
    case "meter":
      return [`${node.label ? `${node.label}: ` : ""}${node.value} / ${node.max}`];
    case "badge":
      return [node.text];
    case "text":
      return node.text.replace(MARKDOWN_MARKS, "").split("\n");
    case "button":
      return [];
    case "link":
      return [`${node.label}: ${node.to}`];
    case "empty":
      return [node.title, ...(node.text ? [node.text] : [])];
    case "divider":
      return [""];
    case "form":
      return [
        ...(node.title ? [node.title] : []),
        ...node.fields.map((field) => `${field.label}: ${fieldText(field.value)}`),
      ];
    case "page":
      return [node.title, ...(node.sub ? [node.sub] : []), ...(node.children ?? []).flatMap(lines)];
    case "tabs":
      return node.tabs.flatMap((tab) => [tab.label, ...tab.children.flatMap(lines)]);
    case "board":
      return node.columns.flatMap((column) => [column.title, ...column.items.flatMap(lines)]);
    case "calendar":
      return [node.month, ...node.items.map((item) => `• ${item.date} ${item.title}`)];
    case "split":
      return [...lines(node.main), ...lines(node.side)];
    case "timeline":
      return node.items.map(
        (item) => `• ${item.start}${item.end ? `-${item.end}` : ""} ${item.title}`,
      );
    default:
      return node satisfies never;
  }
}

/** The flat fallback for MCP, Alice and any place that has no markup: every node degrades to a line or two */
export function renderText(node: UiNode): string {
  return lines(node)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
