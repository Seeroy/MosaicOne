import type {
  CalendarLayer,
  CalendarLayerItem,
  CalendarOccurrence,
  SharedCalendarOccurrence,
} from "@mosaic/api-client";
import { addDays, addMinutes, minutesOf, wallOf } from "./calendar-dates";

/** An event of the owner, an event of somebody else's calendar shared with the owner, or a module layer item */
type ItemSource =
  | { kind: "event"; occurrence: CalendarOccurrence }
  | { kind: "shared"; occurrence: SharedCalendarOccurrence }
  | { kind: "layer"; item: CalendarLayerItem; layer: CalendarLayer };

/** In the owner's zone, `end` is exclusive */
export interface GridItem {
  key: string;
  title: string;
  allDay: boolean;
  /** `YYYY-MM-DDTHH:mm` */
  start: string;
  end: string;
  /** a calendar colour token */
  color: string;
  source: ItemSource;
}

/** Grid length of a layer item without a duration */
const POINT_MINUTES = 30;

export function toGridItem(
  occurrence: CalendarOccurrence,
  timeZone: string,
  color = "amber",
): GridItem {
  const base = {
    key: occurrence.key,
    title: occurrence.title,
    color,
    source: { kind: "event", occurrence },
  } as const;
  if (occurrence.allDay) {
    return {
      ...base,
      allDay: true,
      start: `${occurrence.start}T00:00`,
      end: `${addDays(occurrence.end, 1)}T00:00`,
    };
  }
  return {
    ...base,
    allDay: false,
    start: wallOf(occurrence.startsAt, timeZone),
    end: wallOf(occurrence.endsAt, timeZone),
  };
}

export function toSharedGridItem(
  occurrence: SharedCalendarOccurrence,
  timeZone: string,
  color = "amber",
): GridItem {
  const base = {
    key: occurrence.key,
    title: occurrence.title,
    color,
    source: { kind: "shared", occurrence },
  } as const;
  if (occurrence.allDay) {
    return {
      ...base,
      allDay: true,
      start: `${occurrence.start}T00:00`,
      end: `${addDays(occurrence.end, 1)}T00:00`,
    };
  }
  return {
    ...base,
    allDay: false,
    start: wallOf(occurrence.startsAt, timeZone),
    end: wallOf(occurrence.endsAt, timeZone),
  };
}

export function toLayerGridItem(item: CalendarLayerItem, layer: CalendarLayer): GridItem {
  const base = {
    key: `${item.layer}:${item.id}:${item.start}`,
    title: item.title,
    color: layer.color,
    source: { kind: "layer", item, layer },
  } as const;
  if (item.allDay) {
    return {
      ...base,
      allDay: true,
      start: `${item.start.slice(0, 10)}T00:00`,
      end: `${addDays(item.end.slice(0, 10), 1)}T00:00`,
    };
  }
  const start = item.start.length === 10 ? `${item.start}T00:00` : item.start;
  return {
    ...base,
    allDay: false,
    start,
    end: item.end > start ? item.end : addMinutes(start, POINT_MINUTES),
  };
}

export const eventOf = (item: GridItem): CalendarOccurrence | null =>
  item.source.kind === "event" ? item.source.occurrence : null;

/** What somebody else's calendar shows on the grid; null for the owner's own items */
export const sharedOf = (item: GridItem): SharedCalendarOccurrence | null =>
  item.source.kind === "shared" ? item.source.occurrence : null;

/** A layer item is never free or busy */
const isFree = (item: GridItem): boolean =>
  (item.source.kind === "event" || item.source.kind === "shared") && !item.source.occurrence.busy;

/** Free events and layer items that show spent time */
export const isHatched = (item: GridItem): boolean =>
  isFree(item) || (item.source.kind === "layer" && item.source.layer.hatched);

/** The stripes of a hatched item, in the colour of its calendar or module */
export const HATCH =
  "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--c)_16%,var(--surface-solid))_0_6px,var(--surface-solid)_6px_12px)]";

export const isDone = (item: GridItem): boolean =>
  item.source.kind === "layer" && item.source.item.done === true;

export const locationOf = (item: GridItem): string =>
  item.source.kind === "layer" ? "" : item.source.occurrence.location;

const pinned = (item: GridItem): boolean =>
  item.source.kind === "layer" && item.source.item.movable === false;

// what is shared with the owner is changed in its dialog: dragging it onto another calendar's day is not offered
export const canMove = (item: GridItem): boolean =>
  item.source.kind === "event" ||
  (item.source.kind === "layer" && item.source.layer.movable && !pinned(item));

export const canResize = (item: GridItem): boolean =>
  item.source.kind === "event" ||
  (item.source.kind === "layer" && item.source.layer.resizable && !pinned(item));

const touchesDay = (item: GridItem, date: string): boolean =>
  item.start < `${addDays(date, 1)}T00:00` && item.end > `${date}T00:00`;

/** All-day first, then by start */
export function itemsOn(items: readonly GridItem[], date: string): GridItem[] {
  return items
    .filter((item) => touchesDay(item, date))
    .toSorted(
      (a, b) =>
        Number(b.allDay) - Number(a.allDay) ||
        a.start.localeCompare(b.start) ||
        b.end.localeCompare(a.end),
    );
}

/** In minutes from midnight */
export interface DaySegment {
  item: GridItem;
  startMin: number;
  endMin: number;
}

export function segmentsOn(items: readonly GridItem[], date: string): DaySegment[] {
  const open = `${date}T00:00`;
  const close = `${addDays(date, 1)}T00:00`;
  return items
    .filter((item) => !item.allDay && touchesDay(item, date))
    .map((item) => ({
      item,
      startMin: item.start < open ? 0 : minutesOf(item.start),
      endMin: item.end >= close ? 1440 : minutesOf(item.end),
    }));
}

export interface Placement {
  segment: DaySegment;
  /** zero based column among overlapping items */
  column: number;
  columns: number;
}

export interface Overflow {
  startMin: number;
  count: number;
}

/** Overlapping items share a cluster, columns past `maxColumns` are only counted */
export function layoutColumns(
  segments: readonly DaySegment[],
  maxColumns = 3,
): { placed: Placement[]; overflow: Overflow[] } {
  const sorted = segments.toSorted(
    (a, b) =>
      a.startMin - b.startMin || b.endMin - a.endMin || a.item.key.localeCompare(b.item.key),
  );
  const placed: Placement[] = [];
  const overflow: Overflow[] = [];

  let cluster: Array<{ segment: DaySegment; column: number }> = [];
  let columnEnds: number[] = [];
  let clusterEnd = -1;

  const flush = (): void => {
    if (cluster.length === 0) return;
    const columns = Math.min(columnEnds.length, maxColumns);
    let hidden = 0;
    let firstHidden = 1440;
    for (const entry of cluster) {
      if (entry.column < maxColumns) placed.push({ ...entry, columns });
      else {
        hidden += 1;
        firstHidden = Math.min(firstHidden, entry.segment.startMin);
      }
    }
    if (hidden > 0) overflow.push({ startMin: firstHidden, count: hidden });
    cluster = [];
    columnEnds = [];
  };

  for (const segment of sorted) {
    if (segment.startMin >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    let column = columnEnds.findIndex((end) => end <= segment.startMin);
    if (column < 0) column = columnEnds.length;
    columnEnds[column] = segment.endMin;
    cluster.push({ segment, column });
    clusterEnd = Math.max(clusterEnd, segment.endMin);
  }
  flush();
  return { placed, overflow };
}
