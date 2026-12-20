import type { Job } from "@mosaic/api-client";
import { type Frequency, presetOf, ruleOf, type Weekday } from "./job-schedule.ts";
import { linesOf } from "../../shared/text/lines.ts";

// api defaults, shown so the owner sees what an empty field means
const DEFAULT_RUN_BUDGET = "20";
const DEFAULT_MONTH_BUDGET = "500";
const DEFAULT_RULE = "FREQ=DAILY";

/** Prefill from a duplicated job or a template */
export type JobPrefill = Pick<Job, "title" | "instruction" | "rrule" | "time" | "modelRole"> &
  Partial<
    Pick<
      Job,
      | "sources"
      | "delivery"
      | "format"
      | "runBudgetRub"
      | "monthBudgetRub"
      | "adjustments"
      | "timeZone"
      | "skipHolidays"
    >
  >;

/** The fields of the job form as typed */
export interface JobDraft {
  title: string;
  instruction: string;
  frequency: Frequency;
  days: readonly Weekday[];
  time: string;
  /** counts only while the frequency is Monday to Friday */
  skipHolidays: boolean;
  sources: string;
  delivery: Job["delivery"];
  format: Job["format"];
  runBudget: string;
  monthBudget: string;
  adjustments: string;
  modelRole: Job["modelRole"];
}

const budgetText = (value: number | null | undefined, fallback: string): string =>
  value === undefined ? fallback : String(value ?? "");

const parseBudget = (text: string): number | null => {
  const value = Number(text.replace(",", "."));
  return text.trim() === "" || !Number.isFinite(value) || value <= 0 ? null : value;
};

export function draftOf(source: JobPrefill | null): JobDraft {
  const preset = presetOf(source?.rrule ?? DEFAULT_RULE);
  return {
    title: source?.title ?? "",
    instruction: source?.instruction ?? "",
    frequency: preset.frequency,
    days: preset.days.length > 0 ? preset.days : ["MO"],
    time: source?.time ?? "09:00",
    skipHolidays: source?.skipHolidays ?? true,
    sources: source?.sources?.join("\n") ?? "",
    delivery: source?.delivery ?? "main",
    format: source?.format ?? "auto",
    runBudget: budgetText(source?.runBudgetRub, DEFAULT_RUN_BUDGET),
    monthBudget: budgetText(source?.monthBudgetRub, DEFAULT_MONTH_BUDGET),
    adjustments: source?.adjustments ?? "",
    modelRole: source?.modelRole ?? "chat",
  };
}

export const isComplete = (draft: JobDraft): boolean =>
  draft.title.trim() !== "" &&
  draft.instruction.trim() !== "" &&
  (draft.frequency !== "weekly" || draft.days.length > 0);

/** The body of both create and update, `adjustments` is only for update */
export const jobBody = (draft: JobDraft, source: JobPrefill | null) => ({
  title: draft.title.trim(),
  instruction: draft.instruction.trim(),
  rrule: ruleOf({ frequency: draft.frequency, days: draft.days }, source?.rrule ?? DEFAULT_RULE),
  time: draft.time,
  skipHolidays: draft.skipHolidays,
  modelRole: draft.modelRole,
  sources: linesOf(draft.sources),
  delivery: draft.delivery,
  format: draft.format,
  runBudgetRub: parseBudget(draft.runBudget),
  monthBudgetRub: parseBudget(draft.monthBudget),
});
