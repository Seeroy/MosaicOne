import { ASK_KINDS, ASK_STATUSES } from "@mosaic/agent/asks";
import { FieldValueSchema, FormFieldSchema } from "@mosaic/renderer";
import { z } from "zod";

const Localized = z.object({ ru: z.string(), en: z.string() });
const Module = z.object({ slug: z.string(), name: Localized, tileColor: z.string() });
const Clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const AskFormSchema = z
  .object({
    /** `<slug>.<intake>`, what `recordAskForm` names */
    intake: z.string(),
    title: z.string(),
    /** what a gap of the evening asks, null for a follow-up */
    question: z.string().nullable(),
    module: Module,
    fields: z.array(FormFieldSchema),
  })
  .meta({ id: "AskForm" });

const AskCardItemSchema = z
  .object({
    key: z.string(),
    title: z.string(),
    module: Module.nullable(),
    fields: z.array(FormFieldSchema),
    state: z.enum(["waiting", "saved", "failed"]),
    /** the code of the reason it was not written */
    error: z.string().nullable(),
    /** the record "Undo" takes back */
    draftId: z.uuid().nullable(),
  })
  .meta({ id: "AskCardItem" });

export const AskViewSchema = z
  .object({
    id: z.uuid(),
    kind: z.enum(ASK_KINDS),
    status: z.enum(ASK_STATUSES),
    title: z.string(),
    body: z.string(),
    module: Module.nullable(),
    createdAt: z.date(),
    expiresAt: z.date(),
    /** the code of why the last free answer made no card */
    error: z.string().nullable(),
    /** the screen a hint leads to */
    link: z.string().nullable(),
    /** how a question about a missing field is answered; null for the other kinds */
    answer: z
      .object({
        type: z.enum(["text", "number", "date"]),
        choices: z.array(z.object({ label: z.string(), value: z.string() })),
      })
      .nullable(),
    /** the forms that record something without a model */
    forms: z.array(AskFormSchema),
    /** what a free answer was taken apart into; written only on confirmation */
    card: z.array(AskCardItemSchema),
    /** what the day of an evening talk has already */
    filled: z.array(z.string()),
    /** a follow-up whose record is complete: "yes" writes it at once */
    acceptable: z.boolean(),
    /** a free answer in words can be sorted: a model is there to do it */
    typed: z.boolean(),
  })
  .meta({ id: "Ask" });
export type AskView = z.output<typeof AskViewSchema>;

export const AskListSchema = z.object({ asks: z.array(AskViewSchema) }).meta({ id: "AskList" });

export const AskDecisionSchema = z
  .object({ decision: z.enum(["yes", "no", "never"]) })
  .meta({ id: "AskDecision" });

export const AskValueSchema = z
  .object({ value: z.string().trim().min(1).max(500) })
  .meta({ id: "AskValue" });

export const AskRecordSchema = z
  .object({
    intake: z.string().min(1).max(100),
    /** the fields as the form holds them; a field not named keeps what the question carries */
    values: z.record(z.string(), FieldValueSchema),
  })
  .meta({ id: "AskRecord" });

export const AskAnswerSchema = z
  .object({ text: z.string().trim().min(1).max(8000) })
  .meta({ id: "AskAnswer" });

export const AskConfirmSchema = z
  .object({
    /** the items to write, as they were edited; the ones left out are dropped */
    items: z
      .array(z.object({ key: z.string(), values: z.record(z.string(), FieldValueSchema) }))
      .max(10),
  })
  .meta({ id: "AskConfirm" });

export const AskResultSchema = z
  .object({
    ask: AskViewSchema,
    /** the record just written, for "Undo"; null when nothing was */
    draftId: z.uuid().nullable(),
  })
  .meta({ id: "AskResult" });

const SettingsShape = {
  enabled: z.boolean(),
  followUps: z.boolean(),
  missing: z.boolean(),
  hints: z.boolean(),
  evening: z.boolean(),
  eveningTime: Clock,
  dailyLimit: z.number().int().min(0).max(20),
  mutedModules: z.array(z.string().max(60)).max(100),
  mutedKeys: z.array(z.string().max(200)).max(500),
};

export const AskSettingsBodySchema = z.object(SettingsShape).meta({ id: "AskSettingsBody" });

export const AskSettingsSchema = z
  .object({
    ...SettingsShape,
    /** the active modules that may ask something */
    modules: z.array(Module),
    /** what "never offer again" has switched off, as it was last asked */
    muted: z.array(z.object({ key: z.string(), title: z.string() })),
  })
  .meta({ id: "AskSettings" });
