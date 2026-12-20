import {
  AskAnswerSchema,
  AskErrorSchema,
  AskSectionIdSchema,
  MAX_QUESTION_CHARS,
} from "@mosaic/agent";
import { z } from "zod";

export const AskStatusSchema = z
  .object({
    available: z.boolean(),
    /** why a question would not be answered now; a spent limit still lets the owner confirm one */
    reason: z
      .enum(["disabled", "not_configured", "limit_day", "limit_period", "limit_shared"])
      .nullable(),
  })
  .meta({ id: "SearchAskStatus" });

export const AskBodySchema = z
  .object({
    question: z.string().trim().min(2).max(MAX_QUESTION_CHARS),
    /** the owner agreed to pay past a spending limit of the hub */
    overLimit: z.boolean().optional(),
  })
  .meta({ id: "SearchAskBody" });

export const AskAcceptedSchema = z.object({ id: z.uuid() }).meta({ id: "SearchAskAccepted" });

export const AskStateSchema = z
  .object({
    status: z.enum(["queued", "running", "done", "failed", "cancelled"]),
    /** the text is plain and cites the links by number; set when done */
    answer: AskAnswerSchema.nullable(),
    error: AskErrorSchema.nullable(),
  })
  .meta({ id: "SearchAnswer" });

export const SectionListSchema = z
  .object({
    sections: z.array(
      z.object({
        /** a source of the core, or `module:<slug>` */
        id: z.string(),
        /** the name of the module, only for a module */
        name: z.object({ ru: z.string(), en: z.string() }).nullable(),
        /** whether the model of a question may see it */
        shared: z.boolean(),
      }),
    ),
  })
  .meta({ id: "SearchSections" });

export const SectionsBodySchema = z
  .object({
    /** the whole list of sections kept from the model */
    hidden: z.array(AskSectionIdSchema).max(100),
  })
  .meta({ id: "SetSearchSectionsBody" });
