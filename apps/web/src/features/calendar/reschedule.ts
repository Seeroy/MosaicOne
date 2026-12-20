import { addDays, addMinutes, diffMinutes } from "./calendar-dates";
import type { GridItem } from "./calendar-items";
import type { Span } from "./gestures";

export type Change =
  | {
      kind: "event";
      eventId: string;
      /** set for one occurrence of a series: only that one moves */
      occurrence: string | null;
      next: Span;
      previous: Span;
    }
  | { kind: "layer"; layer: string; itemId: string; allDay: boolean; next: Span; previous: Span };

const asDays = (span: Span): Span => ({
  start: span.start.slice(0, 10),
  end: addDays(span.end.slice(0, 10), -1),
});

export function changeOf(item: GridItem, span: Span): Change {
  const here: Span = { start: item.start, end: item.end };
  const { source } = item;
  if (source.kind === "layer")
    return {
      kind: "layer",
      layer: source.layer.key,
      itemId: source.item.id,
      allDay: item.allDay,
      next: item.allDay ? asDays(span) : span,
      previous: item.allDay ? asDays(here) : here,
    };
  // an item of somebody else's calendar is never dragged, the grid does not offer it
  if (source.kind === "shared") throw new Error("A shared event is changed in its dialog");
  const { occurrence } = source;
  const previous: Span = { start: occurrence.start, end: occurrence.end };
  // the event keeps its own zone: it moves by as much as it moved on the owner's grid
  const byStart = diffMinutes(item.start, span.start);
  const byEnd = diffMinutes(item.end, span.end);
  const shift = (value: string, minutes: number): string =>
    occurrence.allDay ? addDays(value, Math.round(minutes / 1440)) : addMinutes(value, minutes);
  return {
    kind: "event",
    eventId: occurrence.eventId,
    occurrence: occurrence.recurring ? occurrence.recurrenceId : null,
    next: { start: shift(previous.start, byStart), end: shift(previous.end, byEnd) },
    previous,
  };
}
