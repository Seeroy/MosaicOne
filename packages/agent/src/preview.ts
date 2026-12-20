import type { ToolPreview } from "@mosaic/sdk";
import { z } from "zod";
import { PlanStepSchema } from "./plan.ts";

/** What a card shows: a module's summary or properties, or the agent's own plan and question cards */
export type AgentPreview =
  | Exclude<ToolPreview, { kind: "properties" }>
  | (Extract<ToolPreview, { kind: "properties" }> & {
      /** a fingerprint of what the card described; the confirmed run gets it back and refuses anything else */
      pin?: string | undefined;
    })
  | { kind: "plan"; steps: Array<z.output<typeof PlanStepSchema>> }
  | {
      kind: "question";
      question: string;
      options: string[];
      multiple: boolean;
      allowCustom: boolean;
    };

export const AgentPreviewSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("summary"), text: z.string() }),
  z.object({
    kind: z.literal("properties"),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
    pin: z.string().optional(),
  }),
  z.object({ kind: z.literal("plan"), steps: z.array(PlanStepSchema) }),
  z.object({
    kind: z.literal("question"),
    question: z.string(),
    options: z.array(z.string()),
    multiple: z.boolean(),
    allowCustom: z.boolean(),
  }),
]);
