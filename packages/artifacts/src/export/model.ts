/** One stretch of text with the same look */
export interface Run {
  text: string;
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
  link: string | null;
}

export interface ListItem {
  /** null for a plain item, otherwise the state of its checkbox */
  checked: boolean | null;
  blocks: Block[];
}

export type Align = "left" | "center" | "right";

export type Block =
  | { type: "heading"; level: number; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "list"; ordered: boolean; start: number; items: ListItem[] }
  | { type: "code"; text: string }
  | { type: "quote"; blocks: Block[] }
  | { type: "table"; align: Align[]; header: Run[][]; rows: Run[][][] }
  | { type: "rule" };
