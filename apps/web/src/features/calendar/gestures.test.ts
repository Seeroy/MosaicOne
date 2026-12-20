import { describe, expect, test } from "bun:test";
import type { CalendarLayer } from "@mosaic/api-client";
import { toLayerGridItem } from "./calendar-items";
import {
  type Drag,
  edgesOf,
  movedSpan,
  resizedSpan,
  selectionOf,
  snapWithNeighbours,
  swipeOf,
  zoomedHour,
} from "./gestures";
import { changeOf } from "./reschedule";

const layer: CalendarLayer = {
  key: "acme.due",
  module: "acme",
  moduleName: { ru: "Acme", en: "Acme" },
  title: "Due",
  color: "sky",
  movable: true,
  resizable: true,
  completable: false,
  hatched: false,
};

const item = (id: string, start: string, end: string) =>
  toLayerGridItem(
    {
      layer: "acme.due",
      id,
      title: id,
      start: `2026-12-03T${start}`,
      end: `2026-12-03T${end}`,
      allDay: false,
    },
    layer,
  );

const drag = (kind: Drag["kind"], from: [string, number], to: [string, number]): Drag => ({
  kind,
  item: item("a", "10:00", "11:00"),
  from: { date: from[0], minute: from[1] },
  to: { date: to[0], minute: to[1] },
});

describe("snapping", () => {
  test("goes to the step, or to the edge of a neighbour that is closer", () => {
    expect(snapWithNeighbours(637, 15, [])).toBe(630);
    expect(snapWithNeighbours(638, 15, [])).toBe(645);
    expect(snapWithNeighbours(638, 15, [640])).toBe(640);
    expect(snapWithNeighbours(660, 15, [640])).toBe(660);
  });

  test("a selection grows either way and is never shorter than a step", () => {
    expect(selectionOf(600, 602, 15)).toEqual({ startMin: 600, endMin: 615 });
    expect(selectionOf(700, 610, 30)).toEqual({ startMin: 600, endMin: 720 });
    expect(selectionOf(1439, 1500, 15)).toEqual({ startMin: 1425, endMin: 1440 });
  });
});

describe("moving and stretching", () => {
  test("a move keeps the length and follows the days and the minutes", () => {
    expect(movedSpan(drag("move", ["2026-12-03", 620], ["2026-12-05", 712]), 15, [])).toEqual({
      start: "2026-12-05T11:30",
      end: "2026-12-05T12:30",
    });
  });

  test("either edge sticks to a neighbour", () => {
    // the end lands next to something that starts at 14:05
    expect(movedSpan(drag("move", ["2026-12-03", 600], ["2026-12-03", 781]), 15, [845])).toEqual({
      start: "2026-12-03T13:05",
      end: "2026-12-03T14:05",
    });
  });

  test("a stretch never goes before the start", () => {
    expect(resizedSpan(drag("resize", ["2026-12-03", 660], ["2026-12-03", 752]), 15, [])).toEqual({
      start: "2026-12-03T10:00",
      end: "2026-12-03T12:30",
    });
    expect(resizedSpan(drag("resize", ["2026-12-03", 660], ["2026-12-03", 300]), 15, [])).toEqual({
      start: "2026-12-03T10:00",
      end: "2026-12-03T10:15",
    });
  });

  test("the edges of a day leave out the item being dragged", () => {
    const items = [item("a", "10:00", "11:00"), item("b", "12:00", "13:00")];
    expect(edgesOf(items, "2026-12-03", items[0]?.key ?? null)).toEqual([720, 780]);
  });
});

describe("swipe and pinch", () => {
  test("a swipe is far or fast, and more across than down", () => {
    expect(swipeOf(-120, 10, 400)).toBe(1);
    expect(swipeOf(90, 5, 400)).toBe(-1);
    expect(swipeOf(-40, 0, 40)).toBe(1);
    expect(swipeOf(-40, 0, 400)).toBeNull();
    expect(swipeOf(-100, 90, 200)).toBeNull();
  });

  test("squeezing past the smallest hour asks for the view further out", () => {
    expect(zoomedHour(52, 1.5)).toEqual({ height: 78, out: false });
    expect(zoomedHour(40, 0.5)).toEqual({ height: 28, out: true });
    expect(zoomedHour(100, 2)).toEqual({ height: 120, out: false });
  });
});

describe("what a drop changes", () => {
  test("an event is moved in its own zone by as much as it moved on screen", () => {
    const moved = changeOf(
      {
        key: "e",
        title: "Call",
        allDay: false,
        color: "amber",
        start: "2026-12-03T10:00",
        end: "2026-12-03T11:00",
        source: {
          kind: "event",
          occurrence: {
            key: "e",
            eventId: "e",
            calendarId: "c",
            title: "Call",
            notes: "",
            location: "",
            allDay: false,
            start: "2026-12-03T08:00",
            end: "2026-12-03T09:00",
            timeZone: "Europe/Warsaw",
            startsAt: new Date("2026-12-03T07:00:00Z"),
            endsAt: new Date("2026-12-03T08:00:00Z"),
            recurring: true,
            recurrenceId: "2026-12-03T08:00",
            modified: false,
            busy: true,
            reminders: [],
            ref: null,
          },
        },
      },
      { start: "2026-12-04T10:30", end: "2026-12-04T12:00" },
    );
    expect(moved).toEqual({
      kind: "event",
      eventId: "e",
      occurrence: "2026-12-03T08:00",
      next: { start: "2026-12-04T08:30", end: "2026-12-04T10:00" },
      previous: { start: "2026-12-03T08:00", end: "2026-12-03T09:00" },
    });
  });

  test("a layer item goes in the owner's wall clock, a whole day as dates", () => {
    const day = toLayerGridItem(
      {
        layer: "acme.due",
        id: "d",
        title: "d",
        start: "2026-12-03",
        end: "2026-12-04",
        allDay: true,
      },
      layer,
    );
    expect(changeOf(day, { start: "2026-12-05T00:00", end: "2026-12-07T00:00" })).toMatchObject({
      kind: "layer",
      next: { start: "2026-12-05", end: "2026-12-06" },
      previous: { start: "2026-12-03", end: "2026-12-04" },
    });
  });
});
