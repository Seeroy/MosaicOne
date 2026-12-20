import type { UiNode } from "@mosaic/renderer";
import { InlineKeyboard } from "grammy";
import { contentOf } from "../blocks.ts";
import { marked } from "../marks.ts";
import { format } from "../texts.ts";
import { ChatTransport } from "../transport.ts";
import { type CardTarget, type PendingCall, sendCard } from "./replies.ts";

export const APPROVE_ALL_CALLBACK = /^da:([0-9a-f-]{36}:\d{1,4})$/;
export const ONE_BY_ONE_CALLBACK = /^ds:([0-9a-f-]{36}:\d{1,4})$/;

/** The calls in their order, those of one group together */
function cardUnits(calls: readonly PendingCall[]): PendingCall[][] {
  const units = new Map<string, PendingCall[]>();
  for (const call of calls) {
    const key = call.group ?? call.toolCallId;
    units.set(key, [...(units.get(key) ?? []), call]);
  }
  return [...units.values()];
}

/** the words of the preview, as far as they fit under a title */
function noteOf({ preview }: PendingCall): string | undefined {
  if (preview?.kind === "summary") return preview.text;
  if (preview?.kind === "properties")
    return preview.rows.map((row) => `${row.label}: ${row.value}`).join(", ");
  return undefined;
}

async function sendGroupCard(
  target: CardTarget,
  chatId: number,
  group: string,
  calls: readonly PendingCall[],
): Promise<void> {
  const { card } = target.texts;
  const node: UiNode = {
    type: "card",
    title: marked("confirm", format(card.group, { n: String(calls.length) })),
    children: [
      {
        type: "list",
        items: calls.map((call) => {
          const note = noteOf(call);
          return { type: "row" as const, title: call.title, ...(note && { note }) };
        }),
      },
    ],
  };
  const keyboard = new InlineKeyboard()
    .text(card.approveAll, `da:${group}`)
    .text(card.oneByOne, `ds:${group}`);
  await new ChatTransport(target.api, chatId).card(contentOf(node), keyboard);
}

/** The waiting calls of a run: the writes of one step share a card, everything else has its own */
export async function sendCards(
  target: CardTarget,
  chatId: number,
  telegramId: bigint,
  calls: readonly PendingCall[],
): Promise<void> {
  for (const unit of cardUnits(calls)) {
    const [first] = unit;
    if (!first) continue;
    if (unit.length > 1 && first.group !== null)
      await sendGroupCard(target, chatId, first.group, unit);
    else await sendCard(target, chatId, telegramId, first);
  }
}
