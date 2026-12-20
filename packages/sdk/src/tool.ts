import type { z } from "zod";
import type { ToolAttachments } from "./attachments.ts";
import type { OwnerContext } from "./common.ts";

export type ToolKind = "read" | "write" | "destructive";

/** The abort signal, like the owner, comes from the core, never from the model */
export interface ToolRunContext extends OwnerContext {
  signal: AbortSignal;
  /** only in a call made from a chat, not by a `lookup` tool, and with `permissions.attachments` */
  attachments?: ToolAttachments | undefined;
}

/** Words of the interface in both languages of the hub */
export interface ToolLabel {
  ru: string;
  en: string;
}

/** What the owner sees on the confirmation card before a write happens */
export type ToolPreview =
  | { kind: "summary"; text: string }
  | { kind: "properties"; rows: ReadonlyArray<{ label: string; value: string }> };

export interface ToolDefinition<Input extends z.ZodType = z.ZodType> {
  /** `<slug>.<verb>`, the same name for the model and for MCP */
  name: string;
  description: string;
  /** the action in the owner's words, such as "New reminder": no technical names */
  label: ToolLabel;
  kind: ToolKind;
  input: Input;
  /** `write` only: runs at once with "Undo" for ten minutes, the core refuses a reversible tool without `undo` */
  reversible?: boolean;
  /** `read` only: no draft, no stored state, no model call, so a question to the search may use it */
  lookup?: boolean;
  undo?(args: { input: z.output<Input>; ctx: ToolRunContext }): Promise<unknown>;
  /** a write without `reversible` needs a preview: the confirmation card is built from it */
  preview?(args: { input: z.output<Input>; ctx: ToolRunContext }): Promise<ToolPreview>;
  /** one line about this very call, such as "Reminder today at 20:00: haircut", asked before the run */
  summary?(args: { input: z.output<Input>; ctx: ToolRunContext }): string | Promise<string>;
  /**
   * the shared thing a call writes into, null when it only touches the user's own data; without it a tool never
   * gets a writing grant, and with it the core holds every call for a card at each confirmation level (ADR-0079)
   */
  sharedTarget?(args: {
    input: z.output<Input>;
    ctx: ToolRunContext;
  }): { kind: string; id: string } | null | Promise<{ kind: string; id: string } | null>;
  run(args: { input: z.output<Input>; ctx: ToolRunContext }): Promise<unknown>;
}
