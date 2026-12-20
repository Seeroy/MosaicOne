import type { InputRichBlock } from "grammy/types";
import { bold, listBlock, paragraph } from "./blocks.ts";

/** how a brief marks the lines of a section in the body of its notification */
const BULLET = "• ";

/** null without a list so it stays a plain message, the line above a list is its title */
export function listedBlocks(body: string): InputRichBlock[] | null {
  const lines = body.split("\n");
  if (!lines.some((line) => line.startsWith(BULLET))) return null;
  const blocks: InputRichBlock[] = [];
  let items: string[] = [];
  const flush = (): void => {
    blocks.push(...listBlock(items));
    items = [];
  };
  for (const [index, line] of lines.entries()) {
    if (line.startsWith(BULLET)) {
      items.push(line.slice(BULLET.length));
      continue;
    }
    flush();
    if (line.trim() === "") continue;
    blocks.push(paragraph(lines[index + 1]?.startsWith(BULLET) ? bold(line) : line));
  }
  flush();
  return blocks;
}
