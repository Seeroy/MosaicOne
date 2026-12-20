/** no model: the same input always gives the same plan, times are minutes of the owner's day */
export interface Interval {
  start: number;
  end: number;
}

export interface DayShape {
  /** the working hours of the day; null for a day off */
  window: Interval | null;
  lunch: Interval | null;
  /** what the calendar already holds */
  busy: readonly Interval[];
  /** kept free before and after an event and between two blocks */
  buffer: number;
  /** how much of the free time may be planned, percent */
  load: number;
}

export interface Candidate {
  id: string;
  minutes: number;
}

type Unplaced = "day_off" | "over_load" | "no_room";

export interface DayLayout {
  blocks: Array<{ id: string; start: number; minutes: number }>;
  unplaced: Array<{ id: string; minutes: number; reason: Unplaced }>;
}

const STEP = 5;
const up = (minute: number): number => Math.ceil(minute / STEP) * STEP;

function cut(free: readonly Interval[], taken: Interval): Interval[] {
  return free.flatMap((gap) => {
    if (taken.end <= gap.start || taken.start >= gap.end) return [gap];
    const parts: Interval[] = [];
    if (taken.start > gap.start) parts.push({ start: gap.start, end: taken.start });
    if (taken.end < gap.end) parts.push({ start: taken.end, end: gap.end });
    return parts;
  });
}

/** The working hours without lunch and without the events and their buffers */
function freeTime(day: DayShape): Interval[] {
  if (day.window === null) return [];
  let free: Interval[] = [day.window];
  if (day.lunch) free = cut(free, day.lunch);
  for (const event of day.busy)
    free = cut(free, { start: event.start - day.buffer, end: event.end + day.buffer });
  return free;
}

const length = (intervals: readonly Interval[]): number =>
  intervals.reduce((sum, interval) => sum + interval.end - interval.start, 0);

/** The minutes of the day that may be filled with blocks */
export const capacityOf = (day: DayShape): number =>
  Math.floor((length(freeTime(day)) * day.load) / 100);

/** a task is never split, one that fits nowhere is listed with the reason */
export function layDay(day: DayShape, tasks: readonly Candidate[], from = 0): DayLayout {
  const layout: DayLayout = { blocks: [], unplaced: [] };
  const gaps = freeTime(day)
    .map((gap) => ({ start: up(Math.max(gap.start, from)), end: gap.end }))
    .filter((gap) => gap.end > gap.start);
  const capacity = capacityOf(day);
  let used = 0;
  for (const task of tasks) {
    const leave = (reason: Unplaced) =>
      layout.unplaced.push({ id: task.id, minutes: task.minutes, reason });
    if (day.window === null) {
      leave("day_off");
      continue;
    }
    if (used + task.minutes > capacity) {
      leave("over_load");
      continue;
    }
    const gap = gaps.find((candidate) => candidate.end - candidate.start >= task.minutes);
    if (!gap) {
      leave("no_room");
      continue;
    }
    layout.blocks.push({ id: task.id, start: gap.start, minutes: task.minutes });
    gap.start = up(gap.start + task.minutes + day.buffer);
    used += task.minutes;
  }
  layout.blocks.sort((a, b) => a.start - b.start);
  return layout;
}

export interface WeekDay {
  date: string;
  /** minutes that may be planned */
  capacity: number;
}

export interface WeekCandidate extends Candidate {
  dueOn: string;
}

export interface WeekLayout {
  days: Array<{ date: string; ids: string[]; minutes: number }>;
  unplaced: string[];
}

/** the due day is a deadline, so earlier days are tried before later ones, `norm` caps tasks per day */
export function layWeek(
  days: readonly WeekDay[],
  tasks: readonly WeekCandidate[],
  norm: number,
): WeekLayout {
  const filled = days.map((day): WeekDay & { ids: string[]; minutes: number } => ({
    ...day,
    ids: [],
    minutes: 0,
  }));
  const unplaced: string[] = [];
  for (const task of tasks) {
    const found = filled.findIndex((day) => day.date >= task.dueOn);
    // overdue work is due on the first day, work due after the week does not come up
    const due = found < 0 ? filled.length - 1 : found;
    const order = [...filled.slice(0, due + 1).toReversed(), ...filled.slice(due + 1)];
    const day = order.find(
      (candidate) =>
        candidate.ids.length < norm && candidate.minutes + task.minutes <= candidate.capacity,
    );
    if (!day) {
      unplaced.push(task.id);
      continue;
    }
    day.ids.push(task.id);
    day.minutes += task.minutes;
  }
  return {
    days: filled.map(({ date, ids, minutes }) => ({ date, ids, minutes })),
    unplaced,
  };
}
