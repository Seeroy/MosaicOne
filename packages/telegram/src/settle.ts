import { type Context, InlineKeyboard } from "grammy";
import type { InputRichBlock, MessageEntity, RichBlock } from "grammy/types";
import { bold, paragraph } from "./blocks.ts";
import { isNotModified } from "./transport.ts";

/** The blocks of a received rich message as blocks to send; only the kinds the bot itself writes come back */
function echo(block: RichBlock): InputRichBlock[] {
  switch (block.type) {
    case "paragraph":
    case "footer":
      return [{ type: block.type, text: block.text }];
    case "heading":
      return [{ type: "heading", text: block.text, size: block.size }];
    case "pre":
      return [
        { type: "pre", text: block.text, ...(block.language && { language: block.language }) },
      ];
    case "divider":
      return [{ type: "divider" }];
    case "blockquote":
      return [{ type: "blockquote", blocks: block.blocks.flatMap(echo) }];
    case "table":
      return [
        {
          type: "table",
          cells: block.cells,
          ...(block.is_bordered && { is_bordered: true }),
          ...(block.is_striped && { is_striped: true }),
          ...(block.is_compact && { is_compact: true }),
        },
      ];
    case "list":
      return [
        {
          type: "list",
          items: block.items.map((item) => ({
            blocks: item.blocks.flatMap(echo),
            ...(item.has_checkbox && { has_checkbox: true }),
            ...(item.is_checked && { is_checked: true }),
            ...(item.value !== undefined && { value: item.value }),
            ...(item.type && { type: item.type }),
          })),
        },
      ];
    default:
      return [];
  }
}

/** keeps the words and formatting, adds the outcome in bold */
export async function settleMessage(
  ctx: Context,
  status: string,
  keyboard: InlineKeyboard = new InlineKeyboard(),
): Promise<void> {
  const message = ctx.callbackQuery?.message;
  const rich = message && "rich_message" in message ? message.rich_message : undefined;
  const text = message && "text" in message ? message.text : undefined;
  const entities: MessageEntity[] =
    message && "entities" in message ? (message.entities ?? []) : [];
  try {
    if (rich) {
      await ctx.editMessageText(
        { blocks: [...rich.blocks.flatMap(echo), paragraph(bold(status))] },
        { reply_markup: keyboard },
      );
      return;
    }
    const before = text ? `${text}\n\n` : "";
    await ctx.editMessageText(`${before}${status}`, {
      entities: [...entities, { type: "bold", offset: before.length, length: status.length }],
      reply_markup: keyboard,
    });
  } catch (error: unknown) {
    if (!isNotModified(error)) throw error;
  }
}
