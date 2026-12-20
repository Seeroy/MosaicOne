import { addDays, addMinutes, diffMinutes, minutesOf } from "./calendar-dates";
import type { GridItem } from "./calendar-items";
import {
  type Drag,
  type DragKind,
  edgesOf,
  movedSpan,
  resizedSpan,
  selectionOf,
  type Span,
} from "./gestures";

/** A click gives the start, a drag also the end or the last day */
export interface NewSlot {
  date: string;
  /** null for an all-day event */
  startMin: number | null;
  endMin?: number;
  endDate?: string;
}

export function slotOf(drag: Drag, step: number): NewSlot | null {
  if (drag.kind !== "create") return null;
  const { from, to } = drag;
  if (from.minute === null || to.minute === null) {
    const [date, endDate] = from.date <= to.date ? [from.date, to.date] : [to.date, from.date];
    return { date, startMin: null, endDate };
  }
  // an event drawn on an hour grid stays within its start day
  return { date: from.date, ...selectionOf(from.minute, to.minute, step) };
}

export function spanOf(drag: Drag, step: number, items: readonly GridItem[]): Span | null {
  const edges = edgesOf(items, drag.to.date, drag.item?.key ?? null);
  if (drag.kind === "move") return movedSpan(drag, step, edges);
  return drag.kind === "resize" ? resizedSpan(drag, step, edges) : null;
}

export interface Ghost {
  allDay: boolean;
  start: string;
  end: string;
  color: string;
}

export function ghostOf(drag: Drag, step: number, items: readonly GridItem[]): Ghost | null {
  if (drag.item) {
    const span = spanOf(drag, step, items);
    return span ? { allDay: drag.item.allDay, color: drag.item.color, ...span } : null;
  }
  const slot = slotOf(drag, step);
  if (!slot) return null;
  const midnight = `${slot.date}T00:00`;
  return slot.startMin === null
    ? {
        allDay: true,
        color: "amber",
        start: midnight,
        end: `${addDays(slot.endDate ?? slot.date, 1)}T00:00`,
      }
    : {
        allDay: false,
        color: "amber",
        start: addMinutes(midnight, slot.startMin),
        end: addMinutes(midnight, slot.endMin ?? slot.startMin + step),
      };
}

/** Whether a day is among those the ghost covers */
export const covers = (ghost: Ghost, date: string): boolean =>
  ghost.start < `${addDays(date, 1)}T00:00` && ghost.end > `${date}T00:00`;

/** The minutes of one day a timed ghost takes */
export const minutesOn = (ghost: Ghost, date: string): { startMin: number; endMin: number } => ({
  startMin: ghost.start < `${date}T00:00` ? 0 : minutesOf(ghost.start),
  endMin: ghost.end >= `${addDays(date, 1)}T00:00` ? 1440 : minutesOf(ghost.end),
});

/** Keyboard moves: Alt+up/down by a step, Alt+left/right by a day, Shift moves only the end */
export function nudgeOf(
  item: GridItem,
  key: string,
  shift: boolean,
  step: number,
): { kind: DragKind; span: Span } | null {
  const vertical = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
  const days = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
  if (shift) {
    if (item.allDay || vertical === 0) return null;
    const end = addMinutes(item.end, vertical);
    return diffMinutes(item.start, end) >= step
      ? { kind: "resize", span: { start: item.start, end } }
      : null;
  }
  const minutes = days * 1440 + (item.allDay ? 0 : vertical);
  if (minutes === 0) return null;
  return {
    kind: "move",
    span: { start: addMinutes(item.start, minutes), end: addMinutes(item.end, minutes) },
  };
}
