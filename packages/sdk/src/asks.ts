import { z } from "zod";

// plain data so an isolated module declares the same as a built-in one, only `expect` is a function

const Name = z.string().regex(/^[a-z][a-z0-9_-]{0,39}$/);
const FieldName = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,59}$/);
const ToolName = z.string().regex(/^[a-z][a-z0-9-]*\.[a-z][A-Za-z0-9_]*$/);
const Text = z.object({ ru: z.string().min(1).max(300), en: z.string().min(1).max(300) });
const Template = z.string().max(300);
/** `<intake>` of this module, or `<module id>/<intake>` of another one */
const IntakeRef = z.string().regex(/^([a-z0-9.-]+\/)?[a-z][a-z0-9_-]{0,39}$/);

/** a write tool of the module, described for a form and a model */
export const IntakeSchema = z.object({
  /** listed in `exports` of the manifest when other modules may offer it */
  id: Name,
  /** a write tool of this module, never a destructive one */
  tool: ToolName,
  title: Text,
  /** for the model: which words of a free answer belong here */
  about: z.string().min(1).max(300),
  /** the inputs of the tool a form shows, in this order */
  fields: z.array(FieldName).min(1).max(8),
  /** takes an answer typed as it is, when no model is there to take it apart */
  textField: FieldName.optional(),
});
export type Intake = z.output<typeof IntakeSchema>;

/** What may be offered after one of the module's records */
export const FollowUpSchema = z.object({
  id: Name,
  /** a write tool of this module */
  after: ToolName,
  offer: IntakeRef,
  /** one short question; `{field}` takes a value of the record */
  question: Text,
  /** fields the record must have, or nothing is asked */
  when: z.array(FieldName).max(5).default([]),
  /** fields holding a day that must be later than today */
  ahead: z.array(FieldName).max(5).default([]),
  /** fields that make the question pointless */
  unless: z.array(FieldName).max(5).default([]),
  /** inputs of the offered tool, made from the record; one with a value missing is left out */
  prefill: z.record(FieldName, Template).default({}),
});
export type FollowUp = z.output<typeof FollowUpSchema>;

/** the record is saved without it, one question may fill it in later */
export const MissingFieldSchema = z.object({
  id: Name,
  after: ToolName,
  /** the field of the record that is empty */
  field: FieldName,
  unless: z.array(FieldName).max(5).default([]),
  question: Text,
  /** how the answer is typed */
  input: z.enum(["text", "number", "date"]).default("text"),
  /** ready answers; `$today`, `$tomorrow` and `$week` become days of the owner */
  choices: z
    .array(z.object({ label: Text, value: z.string().min(1).max(100) }))
    .max(4)
    .default([]),
  /** the write tool that stores the answer: its input is made from the record, the answer goes into `field` */
  fill: z.object({
    tool: ToolName,
    input: z.record(FieldName, Template).default({}),
    field: FieldName,
  }),
});
export type MissingField = z.output<typeof MissingFieldSchema>;

export const AskDeclarationsSchema = z.object({
  intakes: z.array(IntakeSchema).max(20).default([]),
  followUps: z.array(FollowUpSchema).max(20).default([]),
  missing: z.array(MissingFieldSchema).max(20).default([]),
});
export type AskDeclarations = z.output<typeof AskDeclarationsSchema>;
export type AskDeclarationsInput = z.input<typeof AskDeclarationsSchema>;

/** One thing a module expects of a day: filled already, or a gap the evening talk asks about */
export const ExpectationSchema = z.object({
  id: Name,
  /** the intake of this module an answer goes into */
  intake: Name,
  /** asked while the day lacks it, in the owner's language */
  question: z.string().min(1).max(300),
  filled: z.boolean(),
  /** what the day has already, said in a line of its own */
  summary: z.string().max(200).optional(),
});
export type Expectation = z.output<typeof ExpectationSchema>;

export const ExpectationsSchema = z.array(ExpectationSchema).max(10);

export interface ExpectationRequest {
  userId: string;
  /** the owner's calendar day, `YYYY-MM-DD` */
  date: string;
  timeZone: string;
  locale: string;
}

export type ExpectationProvider = (request: ExpectationRequest) => Promise<readonly Expectation[]>;
