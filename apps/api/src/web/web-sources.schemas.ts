import { SourceSlugSchema } from "@mosaic/web-layer";
import { z } from "zod";

const FeedUrlSchema = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "an http or https address of an RSS or Atom feed");

const BuiltinSourceViewSchema = z
  .object({ id: z.string(), label: z.string() })
  .meta({ id: "BuiltinSource" });

export const WebSourceViewSchema = z
  .object({
    id: z.uuid(),
    /** the name the agent uses to read this feed */
    slug: z.string(),
    title: z.string(),
    url: z.string(),
    enabled: z.boolean(),
    createdAt: z.date(),
  })
  .meta({ id: "WebSource" });

export const WebSourceListSchema = z
  .object({
    builtin: z.array(BuiltinSourceViewSchema),
    custom: z.array(WebSourceViewSchema),
  })
  .meta({ id: "WebSourceList" });

export const CreateWebSourceBodySchema = z
  .object({
    slug: SourceSlugSchema,
    title: z.string().trim().min(1).max(80),
    url: FeedUrlSchema,
  })
  .meta({ id: "CreateWebSourceBody" });

export const UpdateWebSourceBodySchema = z
  .object({
    title: z.string().trim().min(1).max(80).optional(),
    url: FeedUrlSchema.optional(),
    enabled: z.boolean().optional(),
  })
  .refine((body) => Object.keys(body).length > 0, "nothing to change")
  .meta({ id: "UpdateWebSourceBody" });
