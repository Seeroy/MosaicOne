/** Gesture math without the DOM, so it can be tested on its own */

import { addDays, addMinutes, daysBetween, diffMinutes, minutesOf } from "./calendar-dates";
import type { GridItem } from "./calendar-items";

export const LONG_PRESS_MS = 350;
/** Less movement than this is still a click */
export const DRAG_SLOP_PX = 5;
/** Snap distance to edges of other items, in minutes */
const MAGNET_MINUTES = 8;

/** A place on a grid: a day and, on a grid of hours, a minute of it */
export interface GridPoint {
  date: string;
  minute: number | null;
}

export type DragKind = "create" | "move" | "resize";

export interface Drag {
  kind: DragKind;
  item: GridItem | null;
  from: GridPoint;
  to: GridPoint;
}

const snapTo = (minute: number, step: number): number => Math.round(minute / step) * step;

export const snapDown = (minute: number, step: number): number => Math.floor(minute / step) * step;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high);

/** A neighbour edge wins over the grid step if it is closer */
export function snapWithNeighbours(minute: number, step: number, edges: readonly number[]): number {
  let best: number | null = null;
  for (const edge of edges)
    if (
      Math.abs(edge - minute) <= MAGNET_MINUTES &&
      (best === null || Math.abs(edge - minute) < Math.abs(best - minute))
    )
      best = edge;
  return best ?? snapTo(minute, step);
}

/** Works in either direction, at least one step long */
export function selectionOf(
  anchor: number,
  current: number,
  step: number,
): { startMin: number; endMin: number } {
  const first = snapDown(Math.min(anchor, current), step);
  const last = Math.ceil(Math.max(anchor, current) / step) * step;
  const startMin = clamp(first, 0, 1440 - step);
  return { startMin, endMin: clamp(Math.max(last, startMin + step), startMin + step, 1440) };
}

export interface Span {
  /** `YYYY-MM-DDTHH:mm`, end exclusive */
  start: string;
  end: string;
}

const atMinute = (date: string, minute: number): string => addMinutes(`${date}T00:00`, minute);

/** Same length, shifted by the pointer travel */
export function movedSpan(drag: Drag, step: number, edges: readonly number[]): Span | null {
  const { item, from, to } = drag;
  if (!item) return null;
  const days = daysBetween(from.date, to.date);
  const length = diffMinutes(item.start, item.end);
  const date = addDays(item.start.slice(0, 10), days);
  if (item.allDay || from.minute === null || to.minute === null) {
    const start = `${date}T${item.start.slice(11, 16)}`;
    return { start, end: addMinutes(start, length) };
  }
  const wanted = minutesOf(item.start) + (to.minute - from.minute);
  const byStart = snapWithNeighbours(wanted, step, edges);
  // the end snaps too, so items can be placed back to back from either side
  const byEnd = snapWithNeighbours(wanted + length, step, edges) - length;
  const startMin = edges.includes(byStart) || !edges.includes(byEnd + length) ? byStart : byEnd;
  const start = atMinute(date, clamp(startMin, 0, 1440 - step));
  return { start, end: addMinutes(start, length) };
}

/** At least one step after the start */
export function resizedSpan(drag: Drag, step: number, edges: readonly number[]): Span | null {
  const { item, to } = drag;
  if (!item || item.allDay || to.minute === null) return null;
  const end = atMinute(to.date, clamp(snapWithNeighbours(to.minute, step, edges), 0, 1440));
  const least = addMinutes(item.start, step);
  return { start: item.start, end: end > least ? end : least };
}

/** In minutes */
export function edgesOf(items: readonly GridItem[], date: string, except: string | null): number[] {
  const edges: number[] = [];
  for (const item of items) {
    if (item.allDay || item.key === except) continue;
    if (item.start.slice(0, 10) === date) edges.push(minutesOf(item.start));
    if (item.end.slice(0, 10) === date) edges.push(minutesOf(item.end));
  }
  return edges;
}

/** Far or fast enough and clearly not a scroll, 1 means forward */
export function swipeOf(dx: number, dy: number, elapsedMs: number): 1 | -1 | null {
  const across = Math.abs(dx);
  if (across < Math.abs(dy) * 1.5) return null;
  const fast = across > 30 && across / Math.max(elapsedMs, 1) > 0.5;
  if (across < 64 && !fast) return null;
  return dx < 0 ? 1 : -1;
}

export const HOUR_MIN = 28;
const HOUR_MAX = 120;

/** Pinching a grid that is already smallest asks for the wider view */
export function zoomedHour(height: number, factor: number): { height: number; out: boolean } {
  const wanted = height * factor;
  return { height: clamp(wanted, HOUR_MIN, HOUR_MAX), out: factor < 1 && wanted < HOUR_MIN };
}
