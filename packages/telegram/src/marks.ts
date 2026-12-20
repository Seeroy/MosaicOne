/** never in buttons, callback alerts, model words or owner data */
const MARKS = {
  /** a card that waits for a yes before something is written */
  confirm: "📝",
  /** something that cannot be undone, or lets more in */
  danger: "⚠️",
  plan: "🗒",
  question: "❓",
  working: "⏳",
  done: "✅",
  declined: "🚫",
  undone: "↩️",
  stopped: "⏹",
  failed: "❌",
  /** nothing to do any more: decided, expired or gone */
  info: "ℹ️",
  notification: "🔔",
  later: "⏰",
  security: "🔐",
  /** tokens and price under an answer */
  spent: "🪙",
} as const;

export type Mark = keyof typeof MARKS;

const OWN_EMOJI = /^\p{Extended_Pictographic}/u;

/** A text that already begins with an emoji, such as a title a module gave, keeps its own */
export const marked = (mark: Mark, text: string): string =>
  OWN_EMOJI.test(text) ? text : `${MARKS[mark]} ${text}`;
