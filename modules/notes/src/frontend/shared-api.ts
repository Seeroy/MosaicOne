import { z } from "zod";

const Level = z.enum(["read", "write"]);

const SharedNoteSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  snippet: z.string(),
  /** whose note it is */
  owner: z.string(),
  level: Level,
  updatedAt: z.string(),
});

export const SharedNotesSchema = z.object({ notes: z.array(SharedNoteSummarySchema) });

export const SharedNoteSchema = SharedNoteSummarySchema.omit({ snippet: true }).extend({
  body: z.string(),
});

export type SharedNoteSummary = z.output<typeof SharedNoteSummarySchema>;
export type SharedNote = z.output<typeof SharedNoteSchema>;
