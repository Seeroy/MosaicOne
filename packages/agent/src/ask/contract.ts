import { z } from "zod";
import { CORE_SEARCH_SOURCES } from "../search/hub-search.ts";

// A question to the search crosses processes: the api queues it, the worker answers (ADR-0050)

export const ASK_QUEUE_NAME = "search.ask";
export const MAX_QUESTION_CHARS = 500;
/** how long an answer is worth waiting for: a question older than that is neither asked nor shown */
export const ASK_DEADLINE_MS = 90_000;

/** set by the api when the owner takes a question back; the worker looks for it while it answers */
export const askCancelKey = (id: string): string => `search:ask:cancelled:${id}`;

export const AskJobSchema = z.object({ userId: z.uuid(), question: z.string() });

export const AskLinkSchema = z.object({
  /** the number the answer cites it by, from 1 */
  ref: z.number().int().positive(),
  title: z.string(),
  /** the screen of the thing, as the search returned it */
  path: z.string(),
  source: z.enum(["module", ...CORE_SEARCH_SOURCES]),
});
export type AskLink = z.output<typeof AskLinkSchema>;

export const AskAnswerSchema = z.object({
  text: z.string(),
  links: z.array(AskLinkSchema),
  /** null when a price or a rate is unknown */
  costRub: z.number().nullable(),
});
export type AskAnswer = z.output<typeof AskAnswerSchema>;

export const AskErrorSchema = z.object({
  code: z.string(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  detail: z.string().optional(),
});

export const AskOutcomeSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("done"), answer: AskAnswerSchema }),
  z.object({ status: z.literal("failed"), error: AskErrorSchema }),
  z.object({ status: z.literal("cancelled") }),
]);
export type AskOutcome = z.output<typeof AskOutcomeSchema>;
