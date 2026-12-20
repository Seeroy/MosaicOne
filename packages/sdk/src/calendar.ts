import type { JsonObject } from "./common.ts";
import type { Localized } from "./entity.ts";
import type { PointedRef } from "./ref.ts";

/** What a calendar layer is asked for: the owner's period, in the owner's zone */
export interface CalendarLayerRange {
  userId: string;
  /** the period `[from, to)`, ISO 8601 UTC */
  from: string;
  to: string;
  timeZone: string;
  locale: string;
}

/** One thing a layer puts on the calendar: a task due, a block of the day plan, a focus session */
export interface CalendarLayerItem {
  /** the module's own id of the thing, handed back to `move` and `resize` */
  id: string;
  title: string;
  /** `YYYY-MM-DDTHH:mm` on the wall clock of the range's zone, or `YYYY-MM-DD` for an all-day item */
  start: string;
  /** the same; for an all-day item the last day, inclusive */
  end: string;
  allDay: boolean;
  /** `true` is struck through, `false` in the past counts as overdue, leave out for plain events */
  done?: boolean | undefined;
  /** `false` for an item of a movable layer that cannot be dragged, such as one occurrence of a series */
  movable?: boolean | undefined;
  /** the entity the item stands for, opaque to the calendar, as `ref` of an event */
  ref?: PointedRef | undefined;
  /** at most three, each runs a tool of the module under the write policy */
  actions?:
    | ReadonlyArray<{ label: string; tool: string; input?: JsonObject | undefined }>
    | undefined;
}

/** A drag or a stretch on the grid: the new place of an item, on the wall clock of `timeZone` */
export interface CalendarLayerChange {
  userId: string;
  itemId: string;
  start: string;
  end: string;
  allDay: boolean;
  timeZone: string;
}

/** A tick on an item that can be done, or the tick taken back */
export interface CalendarLayerCompletion {
  userId: string;
  itemId: string;
  done: boolean;
  timeZone: string;
}

/** a layer without `move` and `resize` is read-only, they call reversible tools so a drag has "Undo" */
export interface CalendarLayer {
  /** unique inside the module; the calendar names the layer `<slug>.<id>` */
  id: string;
  /** one string is shown in every language */
  title: string | Localized;
  load(range: CalendarLayerRange): Promise<readonly CalendarLayerItem[]>;
  move?(change: CalendarLayerChange): Promise<void>;
  resize?(change: CalendarLayerChange): Promise<void>;
  /** for items with `done`: the screens offer a checkbox, with "Undo" that calls it the other way */
  complete?(change: CalendarLayerCompletion): Promise<void>;
  /** the items are drawn hatched, like time that was spent rather than planned */
  hatched?: boolean | undefined;
}

/** notes stay private */
export interface CalendarEventInfo {
  eventId: string;
  calendarId: string;
  title: string;
  location: string;
  allDay: boolean;
  /** `YYYY-MM-DDTHH:mm` on the wall clock of `timeZone`, or `YYYY-MM-DD` for an all-day event */
  start: string;
  /** the same; for an all-day event the last day, inclusive */
  end: string;
  timeZone: string;
  /** ISO 8601 UTC */
  startsAt: string;
  endsAt: string;
  busy: boolean;
  ref: PointedRef | null;
}

export interface ModuleCalendarInfo {
  id: string;
  name: string;
  /** a name of the palette of the theme */
  color: string;
  isDefault: boolean;
}

/** An event a module puts on the owner's calendar; the times are written as in `CalendarEventInfo` */
export interface ModuleEventFields {
  title: string;
  start: string;
  end: string;
  allDay?: boolean | undefined;
  /** the default calendar when left out */
  calendarId?: string | undefined;
  notes?: string | undefined;
  location?: string | undefined;
  /** the owner's zone when left out */
  timeZone?: string | undefined;
  /** RRULE: FREQ, INTERVAL, BYDAY, COUNT or UNTIL */
  rrule?: string | null | undefined;
  busy?: boolean | undefined;
  /** minutes before the start */
  reminders?: number[] | undefined;
  ref?: PointedRef | null | undefined;
}

export type EventScope = "all" | "this";

/** What `deleteEvent` takes besides the id: one occurrence of a series or all of it */
export interface ModuleEventTarget {
  scope: EventScope;
  occurrence?: string | undefined;
}

export interface ModuleEventPatch extends Partial<ModuleEventFields> {
  /** `this` changes one occurrence of a repeating event, which takes only title, time, place and notes */
  scope?: EventScope | undefined;
  /** the start the rule gave the occurrence, with `scope: "this"` */
  occurrence?: string | undefined;
}
