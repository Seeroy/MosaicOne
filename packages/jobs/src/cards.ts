import { toLocale } from "@mosaic/i18n";
import { isWeekdaysRule, parseRule, repeatWords } from "@mosaic/scheduler";
import { type JobFields, JobDeliverySchema, JobFormatSchema, type JobPatch } from "./schemas.ts";
import type { JobRow } from "./service.ts";

const DELIVERY = {
  ru: { main: "главный разговор", chat: "отдельный чат задания" },
  en: { main: "the main conversation", chat: "a chat of the job" },
} as const;

const FORMAT = {
  ru: { auto: "на усмотрение модели", digest: "подборка", text: "текст", file: "файл" },
  en: { auto: "the model decides", digest: "digest", text: "text", file: "file" },
} as const;

const NO_HOLIDAYS = { ru: ", кроме праздников РФ", en: ", except Russian holidays" } as const;

/** The schedule in words for a card or a list; a rule the scheduler does not know comes back as it was */
export function describeSchedule(
  { rrule, time, skipHolidays }: Pick<JobFields, "rrule" | "time" | "skipHolidays">,
  language: string,
): string {
  try {
    const at = language === "en" ? "at" : "в";
    const except = skipHolidays && isWeekdaysRule(rrule) ? NO_HOLIDAYS[toLocale(language)] : "";
    return `${repeatWords(parseRule(rrule), language)} ${at} ${time}${except}`;
  } catch {
    return `${rrule} ${time}`;
  }
}

const rub = (value: number | null, language: string): string =>
  value === null ? (language === "en" ? "no limit" : "без лимита") : `${value} ₽`;

const LABELS = {
  ru: {
    job: "Задание",
    title: "Название",
    schedule: "Расписание",
    task: "Что делать",
    adjustments: "Уточнения",
    model: "Модель",
    sources: "Источники",
    delivery: "Куда присылать",
    format: "Формат",
    runBudget: "Бюджет на запуск",
    monthBudget: "Бюджет на месяц",
    state: "Состояние",
    until: "на паузе до {day}",
    paused: "на паузе",
    active: "включено",
    fast: "быстрая",
    chat: "основная",
    none: "нет",
    run: "Что будет",
    runNow: "запуск сейчас, вне расписания; результат придёт туда же, куда обычно",
    nothing: "Nothing to change: the job already is like that",
    was: "было",
  },
  en: {
    job: "Job",
    title: "Title",
    schedule: "Schedule",
    task: "Task",
    adjustments: "Feedback",
    model: "Model",
    sources: "Sources",
    delivery: "Delivered to",
    format: "Format",
    runBudget: "Budget per run",
    monthBudget: "Budget per month",
    state: "State",
    until: "paused until {day}",
    paused: "paused",
    active: "on",
    fast: "fast",
    chat: "chat",
    none: "none",
    run: "What happens",
    runNow: "a run now, apart from the schedule; the result comes where it usually does",
    nothing: "Nothing to change: the job already is like that",
    was: "was",
  },
} as const;

export const textsOf = (language: string): (typeof LABELS)[keyof typeof LABELS] =>
  LABELS[toLocale(language)];

export const runBudgetRow = (
  budget: number | null,
  language: string,
): { label: string; value: string } => ({
  label: textsOf(language).runBudget,
  value: rub(budget, language),
});

/** The rows of the card of a new job */
export function describeJob(
  job: JobFields,
  language: string,
): Array<{ label: string; value: string }> {
  const texts = textsOf(language);
  const code = toLocale(language);
  return [
    { label: texts.job, value: job.title },
    { label: texts.schedule, value: describeSchedule(job, language) },
    { label: texts.task, value: job.instruction },
    { label: texts.model, value: texts[job.modelRole] },
    ...(job.sources.length > 0 ? [{ label: texts.sources, value: job.sources.join(", ") }] : []),
    { label: texts.delivery, value: DELIVERY[code][job.delivery] },
    { label: texts.format, value: FORMAT[code][job.format] },
    runBudgetRow(job.runBudgetRub, language),
    { label: texts.monthBudget, value: rub(job.monthBudgetRub, language) },
  ];
}

/** One row per changed field with the old value beside the new one */
export function describeChanges(
  job: JobRow,
  patch: JobPatch,
  language: string,
): Array<{ label: string; value: string }> {
  const texts = textsOf(language);
  const code = toLocale(language);
  const rows: Array<{ label: string; value: string }> = [];
  const change = (label: string, before: string, after: string): void => {
    if (before !== after) rows.push({ label, value: `${after} (${texts.was}: ${before})` });
  };
  const replace = (label: string, before: string, after: string | undefined): void => {
    if (after !== undefined && after !== before)
      rows.push({ label, value: after === "" ? texts.none : after });
  };
  if (patch.title !== undefined) change(texts.title, job.title, patch.title);
  const when = (plan: Pick<JobRow, "rrule" | "time" | "timeZone" | "skipHolidays">): string =>
    `${describeSchedule(plan, language)} (${plan.timeZone})`;
  change(
    texts.schedule,
    when(job),
    when({
      rrule: patch.rrule ?? job.rrule,
      time: patch.time ?? job.time,
      timeZone: patch.timeZone ?? job.timeZone,
      skipHolidays: patch.skipHolidays ?? job.skipHolidays,
    }),
  );
  replace(texts.task, job.instruction, patch.instruction);
  replace(texts.adjustments, job.adjustments, patch.adjustments);
  if (patch.modelRole !== undefined)
    change(texts.model, texts[job.modelRole === "fast" ? "fast" : "chat"], texts[patch.modelRole]);
  if (patch.sources !== undefined)
    change(
      texts.sources,
      job.sources.join(", ") || texts.none,
      patch.sources.join(", ") || texts.none,
    );
  if (patch.delivery !== undefined)
    change(
      texts.delivery,
      DELIVERY[code][JobDeliverySchema.catch("main").parse(job.delivery)],
      DELIVERY[code][patch.delivery],
    );
  if (patch.format !== undefined)
    change(
      texts.format,
      FORMAT[code][JobFormatSchema.catch("auto").parse(job.format)],
      FORMAT[code][patch.format],
    );
  if (patch.runBudgetRub !== undefined)
    change(
      texts.runBudget,
      rub(job.runBudgetRub?.toNumber() ?? null, language),
      rub(patch.runBudgetRub, language),
    );
  if (patch.monthBudgetRub !== undefined)
    change(
      texts.monthBudget,
      rub(job.monthBudgetRub?.toNumber() ?? null, language),
      rub(patch.monthBudgetRub, language),
    );
  if (patch.paused !== undefined || patch.pausedUntil !== undefined) {
    const state = (paused: boolean, until: string | null): string =>
      !paused ? texts.active : until === null ? texts.paused : texts.until.replace("{day}", until);
    const paused = patch.paused ?? (patch.pausedUntil ? true : job.status === "paused");
    const until = patch.pausedUntil ?? null;
    change(texts.state, state(job.status === "paused", job.pausedUntil), state(paused, until));
  }
  return rows;
}
