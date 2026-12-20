import { z } from "zod";

export const Localized = z.object({ ru: z.string().min(1), en: z.string().min(1) });
export const Slug = z
  .string()
  .regex(/^[a-z][a-z0-9-]{1,30}$/, "lowercase letters, digits and dashes");
/** a screen, a counter, an entity or a tour target of a manifest */
export const Word = z.string().regex(/^[a-z][a-z0-9-]*$/, "lowercase letters, digits and dashes");
