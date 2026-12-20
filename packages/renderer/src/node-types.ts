import type { FormField } from "./form.ts";

export const TONES = ["up", "deg", "down", "mnt", "acc", "mut"] as const;
export type Tone = (typeof TONES)[number];

/** the core runs it under the same write policy as a call by the agent */
export type Action =
  | { tool: string; input?: unknown }
  | { open: string; params?: unknown }
  | { navigate: string }
  | { ask: string };

export interface ButtonNode {
  type: "button";
  label: string;
  action: Action;
  variant?: "primary" | "ghost" | "danger" | undefined;
}

export interface BadgeNode {
  type: "badge";
  text: string;
  tone: Tone;
}

export interface RowNode {
  type: "row";
  title: string;
  icon?: string | undefined;
  meta?: string | undefined;
  /** a second line under the title, such as the point of an article */
  note?: string | undefined;
  /** where the title leads: an in-app path or an http(s) address */
  to?: string | undefined;
  tone?: Tone | undefined;
  badges?: BadgeNode[] | undefined;
  actions?: ButtonNode[] | undefined;
}

/** what the owner filled goes into `action.input` over what the view put there */
export interface FormNode {
  type: "form";
  title?: string | undefined;
  fields: FormField[];
  submit: { label: string; action: Extract<Action, { tool: string }> };
}

export interface TabItem {
  id: string;
  label: string;
  icon?: string | undefined;
  count?: number | undefined;
  children: UiNode[];
}

export interface BoardColumn {
  id: string;
  title: string;
  tone?: Tone | undefined;
  items: RowNode[];
}

export interface CalendarMark {
  /** `YYYY-MM-DD` */
  date: string;
  title: string;
  tone?: Tone | undefined;
  to?: string | undefined;
}

export interface TimelineItem {
  /** `HH:mm` */
  start: string;
  end?: string | undefined;
  title: string;
  status?: "open" | "overdue" | "done" | undefined;
  /** what a press on the item does, e.g. "done" for an open task */
  action?: Action | undefined;
}

/** chat and Telegram get the text of these screens */
export type ScreenNode =
  | {
      type: "page";
      title: string;
      sub?: string | undefined;
      actions?: ButtonNode[] | undefined;
      children?: UiNode[] | undefined;
    }
  | { type: "tabs"; tabs: TabItem[]; active?: string | undefined }
  | { type: "board"; columns: BoardColumn[] }
  /** one month, `YYYY-MM`, with what falls on its days */
  | { type: "calendar"; month: string; items: CalendarMark[] }
  | { type: "split"; main: UiNode; side: UiNode }
  /** the hours of one day; items that overlap take their own lanes, `now` draws the line */
  | { type: "timeline"; items: TimelineItem[]; now?: string | undefined };

export type UiNode =
  | ScreenNode
  | FormNode
  | {
      type: "card";
      title: string;
      sub?: string | undefined;
      children?: UiNode[] | undefined;
      actions?: ButtonNode[] | undefined;
      footer?: UiNode | undefined;
    }
  | { type: "section"; title: string; children?: UiNode[] | undefined }
  | {
      type: "stat";
      label: string;
      value: string;
      trend?: { text: string; tone: Tone } | undefined;
      spark?: number[] | undefined;
    }
  | { type: "list"; items: RowNode[] }
  | RowNode
  | { type: "table"; columns: string[]; rows: string[][] }
  | { type: "kv"; items: Array<{ label: string; value: string }> }
  | {
      type: "chart";
      kind: "bar" | "line" | "area" | "sparkline";
      values: number[];
      label?: string | undefined;
      /** one name per value, for the axis and the tooltip */
      labels?: string[] | undefined;
      /** written after a value, like "km" */
      unit?: string | undefined;
    }
  | { type: "meter"; value: number; max: number; label?: string | undefined }
  | BadgeNode
  | { type: "text"; text: string }
  | ButtonNode
  | { type: "link"; label: string; to: string }
  | { type: "empty"; title: string; text?: string | undefined; icon?: string | undefined }
  | { type: "divider" };
