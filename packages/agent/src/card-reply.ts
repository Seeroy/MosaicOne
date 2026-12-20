import { z } from "zod";

const CardReplySchema = z.object({
  type: z.literal("card-reply"),
  toolCallId: z.string(),
  tool: z.string(),
  input: z.string(),
});

/** A part of the owner's message: it was written as a reply to a card that still waited */
export type CardReplyPart = z.infer<typeof CardReplySchema>;

const INPUT_MAX = 20_000;

export const cardReplyPart = (call: {
  id: string;
  name: string;
  input: unknown;
}): CardReplyPart => ({
  type: "card-reply",
  toolCallId: call.id,
  tool: call.name,
  input: JSON.stringify(call.input).slice(0, INPUT_MAX),
});

export function cardReplyOf(parts: unknown): CardReplyPart | null {
  if (!Array.isArray(parts)) return null;
  const found = parts.map((part) => CardReplySchema.safeParse(part)).find((part) => part.success);
  return found?.success ? found.data : null;
}

/** What the model is told about the card the owner replied to */
export function cardReplyNote(parts: unknown): string {
  const reply = cardReplyOf(parts);
  if (!reply) return "";
  return [
    `[written as a reply to the card of a call of ${reply.tool} that waits for the owner, input:`,
    `${reply.input}.`,
    `If the owner asks for a change, call ${reply.tool} again with the whole corrected input,`,
    "the new call replaces the waiting card. Otherwise leave the card as it is]",
  ].join(" ");
}
