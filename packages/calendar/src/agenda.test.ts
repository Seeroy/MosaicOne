import { describe, expect, test } from "bun:test";
import { agendaDays, type AgendaItem, agendaRange } from "./agenda.ts";

const timed = (title: string, start: string, end: string): AgendaItem => ({
  title,
  location: "",
  allDay: false,
  start,
  end,
  done: false,
});

describe("agenda range", () => {
  test("each period knows its days and its neighbours", () => {
    // 2026-12-03 is a Thursday
    expect(agendaRange("week", "2026-12-03", 1)).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
      previous: "2026-11-23",
      next: "2026-12-07",
    });
    expect(agendaRange("week", "2026-12-03", 0).from).toBe("2026-11-29");
    expect(agendaRange("day", "2026-12-31", 1).next).toBe("2027-01-01");
    expect(agendaRange("threeDays", "2026-12-03", 1).to).toBe("2026-12-05");
    expect(agendaRange("month", "2026-12-31", 1)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
      previous: "2026-11-01",
      next: "2027-01-01",
    });
    expect(agendaRange("year", "2026-12-03", 1).previous).toBe("2025-01-01");
  });
});

describe("agenda days", () => {
  const range = { from: "2026-12-03", to: "2026-12-06" };

  test("keeps only days with something, all-day first", () => {
    const days = agendaDays(range, [
      timed("Review", "2026-12-03T13:00", "2026-12-03T14:00"),
      { ...timed("Offsite", "2026-12-03", "2026-12-04"), allDay: true },
    ]);
    expect(days.map((day) => [day.date, day.entries.map((entry) => entry.title)])).toEqual([
      ["2026-12-03", ["Offsite", "Review"]],
      ["2026-12-04", ["Offsite"]],
    ]);
  });

  test("cuts a long event into the days it crosses", () => {
    const days = agendaDays(range, [timed("Trip", "2026-12-03T22:00", "2026-12-05T09:30")]);
    expect(days.map((day) => [day.entries[0]?.start, day.entries[0]?.end])).toEqual([
      ["22:00", "24:00"],
      [null, null],
      ["00:00", "09:30"],
    ]);
  });

  test("an event that ends at midnight stays in its day, a point in time keeps its own", () => {
    const days = agendaDays(range, [
      timed("Late", "2026-12-03T23:00", "2026-12-04T00:00"),
      timed("Ping", "2026-12-05T00:00", "2026-12-05T00:00"),
    ]);
    expect(days.map((day) => day.date)).toEqual(["2026-12-03", "2026-12-05"]);
    expect(days[0]?.entries[0]?.end).toBe("24:00");
  });
});
