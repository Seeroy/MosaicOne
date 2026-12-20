import { z } from "zod";

export const FieldErrorSchema = z
  .object({
    /** dot path to the field, empty for the whole value */
    path: z.string(),
    message: z.string(),
  })
  .meta({ id: "FieldError" });

const ProblemTextSchema = z.object({
  title: z.string(),
  explanation: z.string(),
  action: z.string(),
});

/** the words of a code a module declared, in both languages; `{name}` is filled from `params` */
const ProblemTextsSchema = z
  .object({ ru: ProblemTextSchema, en: ProblemTextSchema })
  .meta({ id: "ProblemTexts" });

/** RFC 9457 plus `code` to translate and `params` for the translation */
export const ProblemDetailsSchema = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    detail: z.string().optional(),
    instance: z.string().optional(),
    code: z.string(),
    /** same value as the X-Request-Id header, quote it when reporting a problem */
    requestId: z.string().optional(),
    params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    errors: z.array(FieldErrorSchema).optional(),
    /** only for `mod.<slug>.<CODE>`: the catalog of the core does not know the codes of modules */
    texts: ProblemTextsSchema.optional(),
  })
  .meta({ id: "ProblemDetails" });

export type FieldError = z.output<typeof FieldErrorSchema>;
export type ProblemDetails = z.output<typeof ProblemDetailsSchema>;
export type ProblemParams = NonNullable<ProblemDetails["params"]>;
export type ProblemTexts = z.output<typeof ProblemTextsSchema>;
