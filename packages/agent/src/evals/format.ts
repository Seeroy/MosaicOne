import { z } from "zod";

// tools of modules are stubs from the file, so a run needs only a model

const StubToolSchema = z
  .strictObject({
    name: z.string().min(1),
    /** a tool of the core: its description, kind and input come from the real tool, only the result is made up */
    core: z.boolean().default(false),
    description: z.string().min(1).optional(),
    kind: z.enum(["read", "write", "destructive"]).default("read"),
    reversible: z.boolean().default(false),
    /** JSON Schema of the input */
    input: z.record(z.string(), z.unknown()).default({ type: "object", properties: {} }),
    /** what every call returns */
    output: z.unknown().optional(),
  })
  .refine((tool) => tool.core || tool.description !== undefined, {
    message: "a stub needs a description, or `core: true`",
    path: ["description"],
  });

const ExpectedCallSchema = z.union([
  z.string().min(1),
  z.strictObject({
    name: z.string().min(1),
    /** fields the call must carry; a string written `~...` is a case-insensitive regular expression */
    input: z.record(z.string(), z.unknown()).optional(),
  }),
]);

const EvalJobSchema = z.strictObject({
  title: z.string().min(1),
  instruction: z.string().min(1),
  sources: z.array(z.string()).default([]),
  /** one of the formats of a job; the package of jobs checks it */
  format: z.string().default("auto"),
  adjustments: z.string().default(""),
  /** keys of items the job has delivered before */
  seen: z.array(z.string()).default([]),
});
export type EvalJob = z.output<typeof EvalJobSchema>;

const CaseFields = z.strictObject({
  name: z.string().min(1),
  /** what the owner says; a case has either this or `job` */
  user: z.string().min(1).optional(),
  /** a scheduled run of a job: nobody is there, only reading works and a write becomes a draft */
  job: EvalJobSchema.optional(),
  mode: z.enum(["hub", "memory", "clean"]).default("hub"),
  /** tools are loaded by group however few there are, as in an installation with many modules */
  onDemand: z.boolean().default(false),
  /** the line is a question to the search (ADR-0050): the real cut down agent over these made up finds */
  ask: z
    .strictObject({
      found: z.array(z.strictObject({ title: z.string().min(1), snippet: z.string().default("") })),
    })
    .optional(),
  locale: z.enum(["ru", "en"]).default("ru"),
  timeZone: z.string().default("Europe/Moscow"),
  /** the moment the line is said, so that "tomorrow" has one answer */
  now: z.iso.datetime({ offset: true }).default("2026-12-03T10:00:00+03:00"),
  memory: z
    .array(
      z.strictObject({ path: z.string(), content: z.string(), always: z.boolean().default(false) }),
    )
    .default([]),
  /** the chat is in this project: its instruction, memory path and files are in the prompt */
  project: z
    .strictObject({
      title: z.string().min(1),
      instruction: z.string().default(""),
      /** records of modules with this tag are in the knowledge base */
      tag: z.string().optional(),
      files: z
        .array(z.strictObject({ title: z.string().min(1), text: z.string().default("") }))
        .default([]),
    })
    .optional(),
  history: z
    .array(z.strictObject({ role: z.enum(["user", "assistant"]), text: z.string() }))
    .default([]),
  tools: z.array(StubToolSchema).default([]),
  expect: z.strictObject({
    /** calls that must happen, in this order; others may happen between them */
    tools: z.array(ExpectedCallSchema).default([]),
    /** tools that must not be called */
    forbid: z.array(z.string()).default([]),
    /** tools whose call must wait for the owner as a card */
    drafts: z.array(z.string()).default([]),
    /** regular expressions the answer must match, case-insensitive */
    reply: z.array(z.string()).default([]),
    /** no tool at all */
    noTools: z.boolean().default(false),
  }),
});

export const EvalCaseSchema = CaseFields.refine(
  (test) => (test.user === undefined) !== (test.job === undefined),
  { message: "a case has either `user` or `job`", path: ["user"] },
);
export type EvalCase = z.output<typeof EvalCaseSchema>;

export const EvalSuiteSchema = z.strictObject({
  suite: z.string().min(1),
  /** sections of the core whose guide goes into the prompt, as it does in the hub */
  skills: z.array(z.string().min(1)).default([]),
  /** tools every case of the file gets; a case may give its own with the same name */
  tools: z.array(StubToolSchema).default([]),
  cases: z.array(EvalCaseSchema).min(1),
});
export type EvalSuite = z.output<typeof EvalSuiteSchema>;

/** A suite from the text of a YAML file; the error names the file and the field */
export function parseSuite(text: string, file: string): EvalSuite {
  const parsed = EvalSuiteSchema.safeParse(Bun.YAML.parse(text));
  if (!parsed.success) {
    const where = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`${file}: ${where}`);
  }
  return parsed.data;
}
