import { z } from "zod";

// texts are frozen once a plan is approved, only statuses change

export const MAX_PLAN_STEPS = 12;
/** More writes than this in a plan that was not approved asks the owner first */
const SOFT_APPROVAL_WRITES = 5;

export const PlanStepSchema = z.object({
  text: z.string().trim().min(1).max(300),
  /** what the step does: read data, change it, or delete it */
  action: z.enum(["read", "write", "delete"]),
  status: z.enum(["pending", "in_progress", "done", "skipped"]),
});

export const PlanInputSchema = z.object({
  steps: z.array(PlanStepSchema).min(1).max(MAX_PLAN_STEPS),
});

export type PlanStep = z.output<typeof PlanStepSchema>;
export type Plan = z.output<typeof PlanInputSchema>;

/** `never`: the plan of a background task, whose start the owner already confirmed */
export type PlanApprovalMode = "soft" | "always" | "never";

/** The same steps with the same texts and actions: only statuses moved */
const isStatusOnlyChange = (current: Plan | null, next: Plan): boolean =>
  current !== null &&
  current.steps.length === next.steps.length &&
  current.steps.every((step, index) => {
    const other = next.steps[index];
    return other !== undefined && other.text === step.text && other.action === step.action;
  });

/** small plans just run since every write inside gets its own draft or card anyway */
export function planNeedsApproval(
  current: Plan | null,
  next: Plan,
  mode: PlanApprovalMode,
): boolean {
  if (mode === "never" || isStatusOnlyChange(current, next)) return false;
  if (mode === "always") return true;
  const writes = next.steps.filter((step) => step.action === "write").length;
  return next.steps.some((step) => step.action === "delete") || writes > SOFT_APPROVAL_WRITES;
}

/** so a finished plan does not linger into the next turn */
export const isPlanFinished = (plan: Plan): boolean =>
  plan.steps.every((step) => step.status === "done" || step.status === "skipped");

export const QuestionInputSchema = z.object({
  question: z.string().trim().min(1).max(400),
  options: z.array(z.string().trim().min(1).max(120)).min(2).max(5),
  multiple: z.boolean().default(false),
  allowCustom: z.boolean().default(false),
});

export type QuestionInput = z.output<typeof QuestionInputSchema>;

/** An answer must be one of the options (or several, or free text when that was allowed) */
export function validateAnswer(
  question: QuestionInput,
  answer: { choices?: string[] | undefined; text?: string | undefined },
): string | null {
  const choices = answer.choices ?? [];
  const text = answer.text?.trim() ?? "";
  if (text !== "") return question.allowCustom && choices.length === 0 ? text : null;
  if (choices.length === 0) return null;
  if (!question.multiple && choices.length > 1) return null;
  if (!choices.every((choice) => question.options.includes(choice))) return null;
  return choices.join(", ");
}
