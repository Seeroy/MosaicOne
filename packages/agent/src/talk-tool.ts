import { z } from "zod";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";

export interface EarlierMessage {
  id: string;
  /** which part it belongs to, so the model can tell one talk from another */
  part: string;
  role: "user" | "assistant";
  at: Date;
  text: string;
}

/** The parts of the main conversation the prompt does not hold (ADR-0048) */
export interface EarlierTalk {
  read(options: {
    limit: number;
    before?: string | undefined;
  }): Promise<{ messages: EarlierMessage[]; hasMore: boolean }>;
}

export const READ_EARLIER_TALK = "read_earlier_talk";

export function createEarlierTalkTool(
  talk: EarlierTalk,
  options: { bringsContent?: boolean } = {},
): CoreTool {
  return defineCoreTool({
    name: READ_EARLIER_TALK,
    label: { ru: "Читаю прошлый разговор", en: "Read the earlier talk" },
    ...(options.bringsContent && { bringsContent: true }),
    description:
      'This conversation is split into parts and you only see the current one. Read the earlier talk when the owner refers to something you do not see ("like yesterday", "that plan", "as I said"). Returns the newest earlier messages, oldest first; pass `before` with the id of the first one to go further back. To find particular words use `search`.',
    kind: "read",
    input: z.object({
      limit: z.number().int().min(1).max(40).default(16),
      before: z.uuid().optional(),
    }),
    run: ({ limit, before }) => talk.read({ limit, before }),
  });
}
