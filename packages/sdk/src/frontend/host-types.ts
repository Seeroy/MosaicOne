import type { ComponentType } from "react";

/** the same shape as an action of the UI schema */
export type ModuleAction =
  | { tool: string; input?: unknown }
  | { open: string; params?: unknown }
  | { navigate: string }
  | { ask: string };

/** `declined` the owner said no, `waiting` closed without a decision and left on the home screen */
export type ActionOutcome =
  | { status: "done"; result: unknown }
  | { status: "declined" }
  | { status: "waiting" }
  | { status: "failed" };

export interface ModuleToast {
  /** `undo` or `action` adds a button and keeps the message longer */
  show(
    message: string,
    options?: { undo?: () => void; action?: { label: string; onClick: () => void } },
  ): void;
  /** a failed request, worded by the error catalog of the core */
  fail(error: unknown): void;
}

export interface RelatedRecordsProps {
  /** the linkable entity of this module, as `ctx.links.register` names it */
  entity: string;
  /** the id of a saved record of that kind */
  id: string;
}

export interface ShareButtonProps {
  /** a kind of `shares` in the manifest, such as `list` */
  kind: string;
  /** the id of a saved thing of that kind */
  id: string;
  /** what the thing is called, for the heading of the window */
  title: string;
  /** the window offers a level that lets the other side change the thing; only for a kind that allows it */
  writable?: boolean | undefined;
}

/** What the page that shows a module component gives it; the core implements it, a module only reads it */
export interface ModuleHost {
  /** the owner's language, `ru` or `en` */
  locale: string;
  /** the strings of the module's `locales` for that language, as dotted keys */
  messages: Readonly<Record<string, string>>;
  /** `replace` swaps the current address instead of adding a step to the history */
  navigate(to: string, options?: { replace?: boolean }): void;
  /** one step back in the history, like the browser button */
  back(): void;
  toast: ModuleToast;
  /** runs an action under the write policy of the core, asking the owner when the policy says so */
  run(action: ModuleAction): Promise<ActionOutcome>;
  /** puts a draft of an entity before the owner */
  propose(entity: string, payload: Readonly<Record<string, unknown>>): Promise<ActionOutcome>;
  /** the block of what is linked to a record, with search and unlinking */
  Related: ComponentType<RelatedRecordsProps>;
  /** the button that opens the window of sharing a thing of the module with another account (ADR-0079) */
  Share: ComponentType<ShareButtonProps>;
}
