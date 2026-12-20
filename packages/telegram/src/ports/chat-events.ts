import type { Action, UiNode, WidgetKind } from "@mosaic/renderer";
import type { SendOutcome } from "./chat.ts";

type PlanStepStatus = "pending" | "in_progress" | "done" | "skipped";

/** What a card shows, as the bot needs it: the agent's preview without the agent's types */
export type ChatPreview =
  | { kind: "summary"; text: string }
  | { kind: "properties"; rows: ReadonlyArray<{ label: string; value: string }> }
  | { kind: "plan"; steps: ReadonlyArray<{ text: string; status: PlanStepStatus }> }
  | {
      kind: "question";
      question: string;
      options: readonly string[];
      multiple: boolean;
      allowCustom: boolean;
    };

/** The part of a run's events that reaches a Telegram chat */
export type ChatEvent =
  /** the run has its turn and begins */
  | { type: "run.started" }
  /** the whole answer so far, not a delta */
  | { type: "text"; text: string }
  /** a tool began; `title` says what it does in the owner's words, so a long call does not look like a hang */
  | { type: "tool.started"; callId: string; title: string }
  | {
      type: "tool.finished";
      callId: string;
      toolCallId: string | null;
      title: string;
      ok: boolean;
      undoable: boolean;
      /** the artifact the call made or changed, which the chat sends after the answer */
      artifactId?: string | undefined;
      /** ran without a card because of the confirmation level */
      withoutCard?: boolean | undefined;
      /** what the call showed, drawn under the answer */
      view?: Omit<ShownView, "sourceId"> | undefined;
    }
  | {
      type: "tool.pending";
      toolCallId: string;
      title: string;
      kind: "read" | "write" | "destructive" | "plan" | "ask";
      preview: ChatPreview | null;
      /** waiting writes with the same value came from one step and share a card */
      group: string | null;
    }
  /** the model failed for a moment and the request is sent again after the wait */
  | { type: "model.retry"; attempt: number; maxAttempts: number; code: string; waitMs: number }
  /** the wait is over */
  | { type: "model.resumed" }
  | {
      type: "run.finished";
      status: "completed" | "failed" | "stopped" | "interrupted" | "awaiting_confirmation";
      messageText: string;
      error?: { code: string; params?: Record<string, string | number> | undefined } | undefined;
    };

/** A view a tool call holds, as the chat draws it */
export interface ShownView {
  /** the tool call that holds the view; its buttons act on it */
  sourceId: string;
  /** the template of the HTML widget; null for a view that is only text and buttons */
  widget: WidgetKind | null;
  node: UiNode;
  /** the owner may keep it on the main screen of the hub */
  pinnable?: boolean | undefined;
}

/** The screens of the hub a press put a widget on, and whether the widget itself is new */
export interface HomePin {
  widgetId: string;
  created: boolean;
  wide: boolean;
  phone: boolean;
}

export type PinResult =
  | { kind: "pinned"; pin: HomePin }
  /** it is on both screens already */
  | { kind: "already" }
  /** `code` of the error catalog says why not */
  | { kind: "failed"; code: string }
  | { kind: "gone" };

/** The short stand-in of an action: callback data and widget queries carry only this */
export interface ActionToken {
  token: string;
  action: Action;
}

/** What came of a button of a view */
export type PressResult =
  | {
      kind: "done";
      /** the view the button belongs to, loaded again */
      refreshed: ShownView | null;
      /** another view an `open` button asked for */
      opened: ShownView | null;
      undo: { toolCallId: string; title: string } | null;
    }
  | { kind: "pending"; card: Extract<ChatEvent, { type: "tool.pending" }> }
  | { kind: "ask"; run: SendOutcome }
  | { kind: "navigate"; path: string }
  /** the tool refused; `code` of the error catalog says why */
  | { kind: "failed"; code: string }
  /** a foreign or expired token, or an action the view no longer holds */
  | { kind: "gone" };
