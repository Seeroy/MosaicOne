import { z } from "zod";

const ProblemText = z.object({ title: z.string(), explanation: z.string(), action: z.string() });

const ProblemShape = z.object({
  code: z.string(),
  requestId: z.string().optional(),
  /** said by the server for the details fold, e.g. what a module answered, already redacted */
  detail: z.string().optional(),
  /** the words of a code a module declared, `mod.<slug>.<CODE>`: the hub's messages do not have them */
  texts: z.object({ ru: ProblemText, en: ProblemText }).optional(),
  /** values for the placeholders of the translation, e.g. retryAfterSeconds */
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  /** what is wrong with single fields of the request */
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});

export type Problem = z.output<typeof ProblemShape>;

/** Anything that is not problem+json counts as a lost connection */
export function toProblem(error: unknown): Problem {
  const parsed = ProblemShape.safeParse(error);
  return parsed.success ? parsed.data : { code: "NETWORK" };
}
