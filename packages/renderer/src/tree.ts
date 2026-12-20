import type { Action, UiNode } from "./node-types.ts";

/** The nodes directly inside a node: what a walk of the tree goes into */
export function childrenOf(node: UiNode): UiNode[] {
  switch (node.type) {
    case "card":
      return [...(node.children ?? []), ...(node.footer ? [node.footer] : [])];
    case "section":
    case "page":
      return node.children ?? [];
    case "tabs":
      return node.tabs.flatMap((tab) => tab.children);
    case "board":
      return node.columns.flatMap((column) => column.items);
    case "split":
      return [node.main, node.side];
    case "list":
      return node.items;
    case "stat":
    case "row":
    case "table":
    case "kv":
    case "chart":
    case "meter":
    case "badge":
    case "text":
    case "button":
    case "link":
    case "empty":
    case "divider":
    case "form":
    case "calendar":
    case "timeline":
      return [];
    default:
      return node satisfies never;
  }
}

/** The actions the buttons of this node itself send, without those of the nodes inside */
export function ownActionsOf(node: UiNode): Action[] {
  switch (node.type) {
    case "card":
    case "page":
    case "row":
      return (node.actions ?? []).map((button) => button.action);
    case "button":
      return [node.action];
    case "timeline":
      return node.items.flatMap((item) => (item.action ? [item.action] : []));
    case "section":
    case "tabs":
    case "board":
    case "split":
    case "list":
    case "stat":
    case "table":
    case "kv":
    case "chart":
    case "meter":
    case "badge":
    case "text":
    case "link":
    case "empty":
    case "divider":
    case "form":
    case "calendar":
      return [];
    default:
      return node satisfies never;
  }
}
