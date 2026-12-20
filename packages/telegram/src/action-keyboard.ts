import { InlineKeyboard } from "grammy";
import { z } from "zod";
import { type ResolvedLinks, screenButton } from "./links.ts";

const Actions = z
  .array(
    z.union([
      z.object({ label: z.string(), tool: z.string() }),
      z.object({ label: z.string(), navigate: z.string() }),
    ]),
  )
  .max(4);

/** two buttons per row, screens need a public https address */
export function actionKeyboard(
  notificationId: string,
  list: unknown,
  links: ResolvedLinks | undefined,
): InlineKeyboard | undefined {
  const actions = Actions.safeParse(list);
  if (!actions.success) return undefined;
  const keyboard = new InlineKeyboard();
  let inRow = 0;
  for (const [index, action] of actions.data.entries()) {
    if (inRow === 2) {
      keyboard.row();
      inRow = 0;
    }
    if ("tool" in action) keyboard.text(action.label, `na:${notificationId}:${index}`);
    else if (!links || !screenButton(keyboard, action.label, action.navigate, links)) continue;
    inRow += 1;
  }
  return keyboard.inline_keyboard.some((row) => row.length > 0) ? keyboard : undefined;
}
