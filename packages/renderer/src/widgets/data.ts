import {
  type Action,
  type ButtonNode,
  type RowNode,
  type Tone,
  type UiNode,
} from "../node-types.ts";
import { childrenOf } from "../tree.ts";
import { type WidgetKind, widgetTemplate } from "./templates.ts";
import type { WidgetTheme } from "./tokens.ts";

/** chat_data of a widget message: the Bot API takes at most this many bytes */
export const MAX_CHAT_DATA_BYTES = 1024;

const STRING_MAX = 40;
const BUTTONS_PER_ROW = 2;
const DRAFT_BUTTONS = 3;
const SPARK_POINTS = 12;

export interface WidgetOptions {
  /** the widget sends the token back with `request`, the bot keeps the action */
  encodeAction(action: Action): string;
  /** the text of the "more" button, given how many rows did not fit */
  more(count: number): string;
  /** where "more" leads in the Mini App */
  openPath?: string | undefined;
  /** the owner's theme; the built-in one when left out */
  theme?: WidgetTheme | undefined;
}

export interface WidgetMessage {
  /** the template of the kind: the same HTML for every widget of it */
  html: string;
  /** the state, at most 1024 bytes */
  chatData: string;
  /** rows that did not fit and went to "more" */
  dropped: number;
}

const bytes = (value: string): number => new TextEncoder().encode(value).length;

const clip = (value: string, max: number = STRING_MAX): string =>
  value.length <= max ? value : `${value.slice(0, max - 3).trimEnd()}...`;

type Button = [label: string, token: string, primary?: 1];
type ListRow = [title: string, meta: string, tone: Tone | "", buttons: Button[]];

interface State {
  t: string;
  s?: string;
  r?: unknown[];
  m?: string;
  o?: string;
  v?: string;
  l?: string;
  d?: string;
  k?: Tone | "";
  g?: number[];
  b?: Button[];
}

const isType = <Type extends UiNode["type"]>(
  node: UiNode,
  type: Type,
): node is Extract<UiNode, { type: Type }> => node.type === type;

/** Depth-first search: a view usually wraps its list or stat in a card */
function find<Type extends UiNode["type"]>(
  node: UiNode,
  type: Type,
): Extract<UiNode, { type: Type }> | null {
  if (isType(node, type)) return node;
  for (const child of childrenOf(node)) {
    const found = find(child, type);
    if (found) return found;
  }
  return null;
}

const titleOf = (node: UiNode): { t: string; s?: string } => {
  if (node.type === "card" || node.type === "page")
    return { t: clip(node.title), ...(node.sub && { s: clip(node.sub) }) };
  if (node.type === "section") return { t: clip(node.title) };
  return { t: "" };
};

const buttonOf = (node: ButtonNode, options: WidgetOptions): Button => {
  const label = clip(node.label, 20);
  const token = options.encodeAction(node.action);
  return node.variant === "primary" ? [label, token, 1] : [label, token];
};

const rowOf = (row: RowNode, options: WidgetOptions): ListRow => [
  clip(row.title),
  clip(row.meta ?? ""),
  row.tone ?? "",
  (row.actions ?? []).slice(0, BUTTONS_PER_ROW).map((action) => buttonOf(action, options)),
];

function stateOf(kind: WidgetKind, node: UiNode, options: WidgetOptions): State {
  const head = titleOf(node);
  switch (kind) {
    case "list": {
      const list = find(node, "list");
      return { ...head, r: (list?.items ?? []).map((row) => rowOf(row, options)) };
    }
    case "stat": {
      const stat = find(node, "stat");
      if (!stat) return { ...head, v: "", l: head.t };
      const values = (stat.spark ?? []).slice(-SPARK_POINTS);
      const low = Math.min(...values);
      const span = Math.max(...values) - low;
      return {
        t: clip(stat.label),
        l: clip(stat.label),
        v: clip(stat.value, 16),
        ...(stat.trend && { d: clip(stat.trend.text), k: stat.trend.tone }),
        // bars are heights in percent: the template has no maths for scaling
        ...(values.length > 1 && {
          g: values.map((value) => (span === 0 ? 50 : Math.round(((value - low) / span) * 100))),
        }),
      };
    }
    case "card": {
      const kv = find(node, "kv");
      return { ...head, r: (kv?.items ?? []).map((item) => [clip(item.label), clip(item.value)]) };
    }
    case "draft": {
      const kv = find(node, "kv");
      const buttons = node.type === "card" ? (node.actions ?? []) : [];
      return {
        ...head,
        r: (kv?.items ?? []).map((item) => [clip(item.label), clip(item.value)]),
        b: buttons.slice(0, DRAFT_BUTTONS).map((button) => buttonOf(button, options)),
      };
    }
    default:
      return kind satisfies never;
  }
}

/** Serializes the state; rows are dropped from the end until it fits, and "more" says how many */
function fitData(state: State, options: WidgetOptions): { json: string; dropped: number } {
  const rows = [...(state.r ?? [])];
  let dropped = 0;
  for (;;) {
    const next: State = {
      ...state,
      ...(state.r && { r: rows }),
      ...(dropped > 0 && {
        m: options.more(dropped),
        ...(options.openPath !== undefined && {
          o: options.encodeAction({ navigate: options.openPath }),
        }),
      }),
    };
    const json = JSON.stringify(next);
    if (bytes(json) <= MAX_CHAT_DATA_BYTES || rows.length === 0) return { json, dropped };
    rows.pop();
    dropped += 1;
  }
}

/** A UI tree as a widget of `kind`: the template and the state that fits chat_data */
export function renderWidget(
  kind: WidgetKind,
  node: UiNode,
  options: WidgetOptions,
): WidgetMessage {
  const { json, dropped } = fitData(stateOf(kind, node, options), options);
  return { html: widgetTemplate(kind, options.theme), chatData: json, dropped };
}
