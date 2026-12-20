/** Day summary computed from calendar items, no model involved */

import { type GridItem, isDone, segmentsOn } from "@/features/calendar/calendar-items";

export const RIBBON_FROM = 8 * 60;
export const RIBBON_TO = 20 * 60;
export const RIBBON_STEP = 30;
export const RIBBON_COLUMNS = (RIBBON_TO - RIBBON_FROM) / RIBBON_STEP;
export const RIBBON_LANES = 3;
// a reminder has no length, so its pill takes two hours or the name is unreadable
const READABLE = 4;

export interface RibbonPill {
  item: GridItem;
  /** zero based half hour of the ribbon */
  column: number;
  span: number;
  lane: number;
}

/** Three lanes between 8:00 and 20:00, pills without a free lane are only counted */
export function ribbonOf(
  items: readonly GridItem[],
  date: string,
): { pills: RibbonPill[]; hidden: number } {
  const ends = Array.from({ length: RIBBON_LANES }, () => 0);
  // preferred pill width in columns, others use another lane while one is free
  const wanted = Array.from({ length: RIBBON_LANES }, () => 0);
  const short = new Set<RibbonPill>();
  const pills: RibbonPill[] = [];
  let hidden = 0;
  const segments = segmentsOn(items, date)
    .filter((segment) => segment.endMin > RIBBON_FROM && segment.startMin < RIBBON_TO)
    .toSorted((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  for (const segment of segments) {
    const column = Math.floor(
      (Math.max(segment.startMin, RIBBON_FROM) - RIBBON_FROM) / RIBBON_STEP,
    );
    const last = Math.ceil((Math.min(segment.endMin, RIBBON_TO) - RIBBON_FROM) / RIBBON_STEP);
    const span = Math.max(1, last - column);
    const roomy = wanted.findIndex((end) => end <= column);
    const lane = roomy >= 0 ? roomy : ends.findIndex((end) => end <= column);
    if (lane < 0) {
      hidden += 1;
      continue;
    }
    ends[lane] = column + span;
    const brief = segment.endMin - segment.startMin <= RIBBON_STEP;
    wanted[lane] = column + (brief ? Math.max(span, READABLE) : span);
    const pill = { item: segment.item, column, span, lane };
    if (brief) short.add(pill);
    pills.push(pill);
  }
  const widened = pills.map((pill, index) => {
    if (!short.has(pill)) return pill;
    const next = pills.slice(index + 1).find((other) => other.lane === pill.lane);
    const room = (next?.column ?? RIBBON_COLUMNS) - pill.column;
    return { ...pill, span: Math.max(pill.span, Math.min(READABLE, room)) };
  });
  return { pills: widened, hidden };
}

export interface Goals {
  done: number;
  total: number;
}

/** Everything doable that day plus every pending draft */
export function goalsOf(items: readonly GridItem[], pendingDrafts: number): Goals {
  const doable = items.filter(
    (item) => item.source.kind === "layer" && item.source.item.done !== undefined,
  );
  return { done: doable.filter(isDone).length, total: doable.length + pendingDrafts };
}

export type DayMessage =
  | { kind: "overdue"; item: GridItem }
  | { kind: "closed" }
  | { kind: "progress"; left: number }
  | { kind: "next"; item: GridItem }
  | { kind: "free" };

export function messageOf(input: {
  overdue: readonly GridItem[];
  today: readonly GridItem[];
  goals: Goals;
  /** `YYYY-MM-DDTHH:mm` */
  now: string;
}): DayMessage {
  const { overdue, today, goals, now } = input;
  const [oldest] = overdue;
  if (oldest && goals.done === 0) return { kind: "overdue", item: oldest };
  if (goals.total > 0 && goals.done === goals.total) return { kind: "closed" };
  if (goals.done > 0) return { kind: "progress", left: goals.total - goals.done };
  const next = today
    .filter((item) => !item.allDay && item.start >= now && !isDone(item))
    .toSorted((a, b) => a.start.localeCompare(b.start))[0];
  if (next) return { kind: "next", item: next };
  if (goals.total > 0) return { kind: "progress", left: goals.total };
  return { kind: "free" };
}

export function moveWidget(widgets: readonly string[], id: string, by: -1 | 1): string[] {
  const from = widgets.indexOf(id);
  const to = from + by;
  const next = [...widgets];
  const other = next[to];
  if (from < 0 || other === undefined) return next;
  next[to] = id;
  next[from] = other;
  return next;
}
