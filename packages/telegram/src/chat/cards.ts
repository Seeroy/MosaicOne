import type { UiNode } from "@mosaic/renderer";
import { InlineKeyboard } from "grammy";
import { contentOf, type RichContent } from "../blocks.ts";
import { deletionKeyboard } from "../deletion.ts";
import { marked } from "../marks.ts";
import type { ChatEvent, ChatPreview } from "../ports/chat-events.ts";
import type { Texts } from "./scope.ts";

export const TOGGLE_CALLBACK = /^mq:([0-9a-f-]{36}):(\d{1,4}):(\d)$/;
export const SUBMIT_CALLBACK = /^ms:([0-9a-f-]{36}):(\d{1,4})$/;
const CHECKED = "☑ ";
const UNCHECKED = "☐ ";
const OPTION_LABEL_MAX = 60;

const truncate = (value: string, max: number): string =>
  value.length <= max ? value : `${value.slice(0, max - 3).trimEnd()}...`;

type PendingCall = Extract<ChatEvent, { type: "tool.pending" }>;

function previewNodes(preview: ChatPreview | null): UiNode[] {
  if (preview === null) return [];
  switch (preview.kind) {
    case "summary":
      return [{ type: "text", text: preview.text }];
    case "properties":
      return [{ type: "kv", items: preview.rows.map((row) => ({ ...row })) }];
    case "plan":
      return [
        {
          type: "list",
          items: preview.steps.map((step) => ({
            type: "row" as const,
            title: step.text,
            ...(step.status === "done" && { tone: "up" as const }),
            ...(step.status === "in_progress" && { tone: "acc" as const }),
          })),
        },
      ];
    case "question":
      return [{ type: "text", text: preview.question }];
    default:
      return preview satisfies never;
  }
}

function cardTitle(kind: PendingCall["kind"], texts: Texts): string {
  switch (kind) {
    case "destructive":
      return marked("danger", texts.card.destructive);
    case "plan":
      return marked("plan", texts.card.plan);
    case "ask":
      return marked("question", texts.card.question);
    case "read":
    case "write":
      return marked("confirm", texts.card.write);
    default:
      return kind satisfies never;
  }
}

/** A multiple choice keeps what is chosen in the buttons themselves, the bot keeps nothing */
function questionKeyboard(event: PendingCall, texts: Texts): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const question = event.preview?.kind === "question" ? event.preview : null;
  if (question?.multiple) {
    question.options.forEach((option, index) => {
      keyboard
        .text(
          `${UNCHECKED}${truncate(option, OPTION_LABEL_MAX)}`,
          `mq:${event.toolCallId}:0:${index}`,
        )
        .row();
    });
    keyboard.text(texts.card.submit, `ms:${event.toolCallId}:0`);
  } else {
    question?.options.forEach((option, index) => {
      keyboard.text(truncate(option, OPTION_LABEL_MAX), `an:${event.toolCallId}:${index}`).row();
    });
  }
  return keyboard.text(texts.card.skip, `dc:n:${event.toolCallId}`);
}

function cardKeyboard(
  event: PendingCall,
  texts: Texts,
  webUrl: string | undefined,
): InlineKeyboard {
  switch (event.kind) {
    case "destructive":
      // always confirmed, and here only by a second button after the first one (spec 6.5)
      return deletionKeyboard(texts.card, event.toolCallId, webUrl);
    case "ask":
      return questionKeyboard(event, texts);
    case "read":
    case "write":
    case "plan":
      return new InlineKeyboard()
        .text(texts.card.confirm, `dc:y:${event.toolCallId}`)
        .text(texts.card.decline, `dc:n:${event.toolCallId}`);
    default:
      return event.kind satisfies never;
  }
}

/** The card of a pending tool call: text from the renderer, buttons from the policy of its kind */
export function cardOf(
  event: PendingCall,
  texts: Texts,
  webUrl: string | undefined,
): { content: RichContent; keyboard: InlineKeyboard } {
  const card: UiNode = {
    type: "card",
    title: cardTitle(event.kind, texts),
    children: [
      // a question and a plan say everything themselves
      ...(event.kind === "ask" || event.kind === "plan"
        ? []
        : [{ type: "text" as const, text: event.title }]),
      ...previewNodes(event.preview),
    ],
  };
  return { content: contentOf(card), keyboard: cardKeyboard(event, texts, webUrl) };
}

/** The keyboard of a multiple choice card with one option flipped */
export function toggled(
  keyboard: InlineKeyboard["inline_keyboard"],
  toolCallId: string,
  mask: number,
): InlineKeyboard {
  const next = keyboard.map((row) =>
    row.map((button) => {
      if (!("callback_data" in button)) return button;
      const option = TOGGLE_CALLBACK.exec(button.callback_data);
      if (option) {
        const index = Number(option[3]);
        const mark = (mask & (1 << index)) === 0 ? UNCHECKED : CHECKED;
        return {
          text: `${mark}${button.text.slice(CHECKED.length)}`,
          callback_data: `mq:${toolCallId}:${mask}:${index}`,
        };
      }
      return SUBMIT_CALLBACK.test(button.callback_data)
        ? { text: button.text, callback_data: `ms:${toolCallId}:${mask}` }
        : button;
    }),
  );
  return new InlineKeyboard(next);
}
