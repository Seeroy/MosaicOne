import { addDays, type ModuleCtx, ModuleError, todayIn } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { busyOn, nowOn, shapeOf } from "./plan-day.ts";
import { ranked } from "./plan-ranking.ts";
import type { DayPlan, WeekPlan } from "./plan-schemas.ts";
import { clockOf, dayBounds, minuteOf } from "./plan-time.ts";
import { capacityOf, layDay, layWeek } from "./planner.ts";
import { planSettings } from "./settings.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksDb } from "./tasks-db.ts";
import type { TasksStore } from "./tasks-store.ts";

class DayHasPassed extends ModuleError {
  constructor() {
    super("DAY_HAS_PASSED", {}, "That day has passed: plan today or a day ahead");
  }
}

export interface PlanRequest {
  userId: string;
  timeZone: string;
  date?: string | undefined;
  /** plan nothing before this time of the day */
  from?: string | undefined;
  /** these tasks first, in this order: what the owner dragged */
  order?: readonly string[] | undefined;
  estimates?: ReadonlyArray<{ taskId: string; minutes: number }> | undefined;
}

export interface PlannerDeps {
  ctx: ModuleCtx;
  db: Kysely<TasksDb>;
  store: TasksStore;
  /** the goals of the day, which are planned before anything else */
  goals: (
    userId: string,
    date: string,
    timeZone: string,
  ) => Promise<ReadonlyArray<{ id: string; pinned: boolean }>>;
}

/** Lays out a day or a week: reads only, nothing is written */
export function planLayout({ ctx, store, goals }: PlannerDeps) {
  const candidates = async (userId: string, date: string, timeZone: string): Promise<TaskRow[]> => {
    const open = await store.list(userId, { view: "open", today: date, limit: 500 });
    const [from, to] = dayBounds(date, timeZone);
    const chosen = new Set((await goals(userId, date, timeZone)).map((goal) => goal.id));
    return open.filter((task) => {
      const planned = task.plannedStart;
      if (planned !== null && planned >= from && planned < to) return true;
      // a task planned for a later day is already taken care of
      if (planned !== null && planned >= to) return false;
      return (task.dueOn !== null && task.dueOn <= date) || chosen.has(task.id);
    });
  };

  const day = async (request: PlanRequest): Promise<DayPlan> => {
    const today = todayIn(request.timeZone);
    const date = request.date ?? today;
    if (date < today) throw new DayHasPassed();
    const settings = await planSettings(ctx.config);
    const busy = await busyOn(ctx, request.userId, date, request.timeZone);
    const chosen = await goals(request.userId, date, request.timeZone);
    // what the owner dragged, then what they pinned
    const first = [
      ...(request.order ?? []),
      ...chosen.filter((goal) => goal.pinned).map((goal) => goal.id),
    ];
    const tasks = ranked(
      await candidates(request.userId, date, request.timeZone),
      first,
      new Set(chosen.map((goal) => goal.id)),
    );
    const guessed = new Map(request.estimates?.map((each) => [each.taskId, each.minutes]) ?? []);
    const minutes = (task: TaskRow): number =>
      task.estimateMinutes ?? guessed.get(task.id) ?? settings.estimate;
    const from = Math.max(
      nowOn(date, request.timeZone),
      request.from === undefined ? 0 : minuteOf(request.from),
    );
    const layout = layDay(
      shapeOf(settings, date, busy),
      tasks.map((task) => ({ id: task.id, minutes: minutes(task) })),
      from,
    );
    const titled = (id: string) => {
      const task = tasks.find((candidate) => candidate.id === id);
      return { taskId: id, title: task?.title ?? "", estimated: task?.estimateMinutes != null };
    };
    return {
      date,
      blocks: layout.blocks.map((block) => ({
        ...titled(block.id),
        start: clockOf(block.start),
        end: clockOf(block.start + block.minutes),
        minutes: block.minutes,
      })),
      unplaced: layout.unplaced.map((left) => ({
        ...titled(left.id),
        minutes: left.minutes,
        reason: left.reason,
      })),
      busy: busy.map((event) => ({
        start: clockOf(event.start),
        end: clockOf(event.end),
        title: event.title,
      })),
    };
  };

  const week = async (request: {
    userId: string;
    timeZone: string;
    from?: string | undefined;
  }): Promise<WeekPlan> => {
    const today = todayIn(request.timeZone);
    const from = request.from ?? today;
    if (from < today) throw new DayHasPassed();
    const settings = await planSettings(ctx.config);
    const days = await Promise.all(
      Array.from({ length: 7 }, async (_, index) => {
        const date = addDays(from, index);
        const shape = shapeOf(
          settings,
          date,
          await busyOn(ctx, request.userId, date, request.timeZone),
        );
        const passed = nowOn(date, request.timeZone);
        const window = shape.window && {
          start: Math.max(shape.window.start, passed),
          end: shape.window.end,
        };
        return {
          date,
          capacity: capacityOf({
            ...shape,
            window: window && window.end > window.start ? window : null,
          }),
        };
      }),
    );
    const open = await store.list(request.userId, { view: "open", today: from, limit: 500 });
    const edge = addDays(from, 6);
    const tasks = ranked(
      open.filter((task) => task.dueOn !== null && task.dueOn <= edge),
      [],
    );
    const minutes = (task: TaskRow): number => task.estimateMinutes ?? settings.estimate;
    const layout = layWeek(
      days,
      tasks.map((task) => ({ id: task.id, dueOn: task.dueOn ?? edge, minutes: minutes(task) })),
      settings.perDay,
    );
    const titled = (id: string) => {
      const task = tasks.find((candidate) => candidate.id === id);
      return { taskId: id, title: task?.title ?? "", minutes: task ? minutes(task) : 0 };
    };
    return {
      from,
      days: layout.days.map((each) => ({ date: each.date, tasks: each.ids.map(titled) })),
      unplaced: layout.unplaced.map(titled),
    };
  };

  return { day, week };
}
