/** A question the agent asks by itself, as the bot words and buttons it (ADR-0052) */
export interface AskMessage {
  id: string;
  kind: "follow_up" | "missing" | "evening" | "hint";
  title: string;
  body: string;
  /** a card of what will be written waits for the owner */
  ready: boolean;
  /** how many records the card holds */
  items: number;
  /** answers to a question about a missing field */
  choices: readonly string[];
  /** the questions of the evening, each with a button of its own */
  gaps: readonly string[];
  /** a reply in free words can be sorted by a model */
  typed: boolean;
  /** the screen a hint leads to */
  link: string | null;
  /** the buttons of the brief inside an evening message */
  actions?: unknown;
}

export type AskPress =
  | { kind: "yes" | "no" | "never" | "reply" | "confirm" | "undo" }
  | { kind: "gap" | "drop" | "value"; index: number };

export type AskOutcome =
  /** `undoId` takes back the one record written, `undoAll` every one of several */
  | { outcome: "done"; undoId?: string | undefined; undoAll?: boolean | undefined }
  | { outcome: "closed"; as: "declined" | "muted" | "done" | "undone" }
  | { outcome: "redraw"; message: AskMessage }
  /** one thing more is needed; a reply to the question sent is read as `expects` */
  | { outcome: "prompt"; question: string; expects: string | null }
  /** nothing in the chat can answer it: the form is in the hub */
  | { outcome: "open" }
  | { outcome: "failed"; code: string }
  | { outcome: "gone" };

export type AskReplyContent =
  | { kind: "text"; text: string }
  | { kind: "voice"; load: () => Promise<{ bytes: Uint8Array; fileName: string; mime: string }> };

export type AskReply =
  | { outcome: "sorting" }
  | { outcome: "done"; undoId?: string | undefined }
  | { outcome: "failed"; code: string }
  | { outcome: "gone" };

export interface AskPort {
  press(telegramId: bigint, askId: string, press: AskPress): Promise<AskOutcome>;
  /** null when the message replied to belongs to no question of theirs */
  reply(telegramId: bigint, messageId: number, content: AskReplyContent): Promise<AskReply | null>;
  sent(telegramId: bigint, askId: string, messageId: number, expects: string | null): Promise<void>;
}
