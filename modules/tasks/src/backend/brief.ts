import {
  type BriefProvider,
  type BriefRequest,
  type BriefSection,
  type ModuleCtx,
  type NotifyAction,
  todayIn,
} from "@mosaic/sdk";
import type { Focus } from "./focus-service.ts";
import type { Goals } from "./goals-service.ts";
import type { PlanService } from "./plan-service.ts";
import type { TasksStore } from "./tasks-store.ts";

const LINES = 7;
const EVENING_LINES = 5;

const WORDS = {
  ru: {
    title: "Задачи на сегодня",
    overdue: "просрочено",
    more: (n: number) => `...и ещё ${n}`,
    goals: (n: number) => `Предлагаю целями дня первые ${n}. Изменить можно в чате`,
    plan: "Разложить день",
    evening: "Задачи: что не закрыто",
    done: (n: number) => `Сделано сегодня: ${n}`,
    focus: (minutes: number) => `Фокус: ${minutes} мин`,
    tomorrow: "Всё на завтра",
    review: "Разобрать по одной",
    clear: "Снять срок",
  },
  en: {
    title: "Tasks for today",
    overdue: "overdue",
    more: (n: number) => `...and ${n} more`,
    goals: (n: number) => `Proposed goals of the day: the first ${n}. Tell the chat to change them`,
    plan: "Plan the day",
    evening: "Tasks: what stayed open",
    done: (n: number) => `Done today: ${n}`,
    focus: (minutes: number) => `Focus: ${minutes} min`,
    tomorrow: "All to tomorrow",
    review: "One by one",
    clear: "Drop the due day",
  },
} as const;

export interface BriefParts {
  ctx: ModuleCtx;
  store: TasksStore;
  goals: Goals;
  plan: PlanService;
  focus: Focus;
}

export function briefOf(parts: BriefParts): BriefProvider {
  return async (request) =>
    request.edition === "evening" ? evening(parts, request) : morning(parts, request);
}

const accepted = async (ctx: ModuleCtx, userId: string, date: string): Promise<boolean> =>
  (await ctx.kv.get(userId, `plan:${date}`)) === true;

async function morning(
  { ctx, store, goals }: BriefParts,
  { userId, date, timeZone, locale }: BriefRequest,
): Promise<BriefSection[]> {
  const words = locale === "en" ? WORDS.en : WORDS.ru;
  const chosen = (await goals.of(userId, date, timeZone))
    .filter((goal) => !goal.task.done)
    .map((goal) => goal.task);
  const listed = await store.list(userId, { view: "today", today: date, limit: LINES + 1 });
  // the goals lead; a pinned one may not even be due today
  const rest = listed.filter((task) => !chosen.some((goal) => goal.id === task.id));
  const due = [...chosen, ...rest];
  const lines: string[] = due
    .slice(0, LINES)
    .map((task) =>
      task.dueOn !== null && task.dueOn < date ? `${task.title} (${words.overdue})` : task.title,
    );
  // the counter, not the cut list, says how many are left: a full page means there may be more
  if (due.length > LINES || listed.length > LINES) {
    const total = (await store.counts(userId, date)).today;
    lines.push(words.more(Math.max(total - LINES, 1)));
  }
  if (chosen.length > 0) lines.push(words.goals(chosen.length));
  const offered = due.length > 0 && !(await accepted(ctx, userId, date));
  return [
    {
      title: words.title,
      lines,
      ...(offered && { actions: [{ label: words.plan, tool: "tasks.plan_day", input: { date } }] }),
    },
  ];
}

/** the carry-over of an accepted plan lives here too */
async function evening(
  { ctx, store, plan, focus }: BriefParts,
  { userId, date, timeZone, locale }: BriefRequest,
): Promise<BriefSection[]> {
  const words = locale === "en" ? WORDS.en : WORDS.ru;
  const open = await store.list(userId, { view: "today", today: date, limit: EVENING_LINES + 1 });
  const lines: string[] = open.slice(0, EVENING_LINES).map((task) => task.title);
  if (open.length > EVENING_LINES) {
    const total = (await store.counts(userId, date)).today;
    lines.push(words.more(Math.max(total - EVENING_LINES, 1)));
  }
  const done = (await store.list(userId, { view: "done", today: date, limit: 100 })).filter(
    (task) => task.doneAt !== null && todayIn(timeZone, task.doneAt) === date,
  );
  if (done.length > 0) lines.push(words.done(done.length));
  const minutes = (await focus.stats({ userId, timeZone, locale })).today;
  if (minutes > 0) lines.push(words.focus(minutes));

  const actions: NotifyAction[] = [];
  if (
    (await accepted(ctx, userId, date)) &&
    (await plan.leftovers(userId, date, timeZone)).length > 0
  )
    actions.push(
      { label: words.tomorrow, tool: "tasks.carry_over", input: { date, action: "tomorrow" } },
      { label: words.review, navigate: "/m/tasks" },
      { label: words.clear, tool: "tasks.carry_over", input: { date, action: "clear" } },
    );
  return [{ title: words.evening, lines, ...(actions.length > 0 && { actions }) }];
}
