import type { ToolSpec } from "./ports.ts";

/** How much a conversation asks before it writes; only the owner changes it (ADR-0047) */
export const CONFIRMATION_LEVELS = ["ask", "auto", "auto_plus"] as const;
export type ConfirmationLevel = (typeof CONFIRMATION_LEVELS)[number];

export interface Confirmation {
  /** read at every write, so a level the owner lowers takes hold within the run */
  level(): Promise<ConfirmationLevel>;
  /** the run already answers content somebody else wrote: a forwarded message or a file */
  broughtIn: boolean;
  /** the same for the message being answered alone, without the talk before it; absent: as `broughtIn` */
  broughtNow?: boolean | undefined;
  /** told before a tool that brings such content runs, for work that outlives the run */
  bringing?(): Promise<void>;
}

export interface AskOptions {
  /** nobody is there to press "Undo", so a reversible write waits as well */
  reversibleToo?: boolean;
  /** the owner asks before any write: nothing runs without a card, an unconfirmed MCP tool included */
  everyWrite?: boolean;
}

/** Whether the write policy of "ask" puts a card in front of this call */
export function asksByDefault(spec: ToolSpec, options: AskOptions = {}): boolean {
  if (spec.kind === "destructive") return true;
  if (spec.kind !== "write") return false;
  if (options.everyWrite) return true;
  return (!spec.reversible || options.reversibleToo === true) && !spec.unconfirmed;
}

/** Whether a call that "ask" would hold still waits for the owner at this level */
export function keepsCard(spec: ToolSpec, level: ConfirmationLevel, broughtIn: boolean): boolean {
  if (spec.alwaysAsks) return true;
  switch (level) {
    case "ask":
      return true;
    case "auto":
      return spec.kind === "destructive" || spec.keepsCard === true || broughtIn;
    case "auto_plus":
      return false;
    default:
      return level satisfies never;
  }
}
