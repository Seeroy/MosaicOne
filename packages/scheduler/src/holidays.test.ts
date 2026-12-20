import { describe, expect, test } from "bun:test";
import { isWeekdaysRule, nextRun } from "./holidays.ts";
import { PRODUCTION_CALENDAR } from "./production-calendar.ts";

const WEEKDAYS = "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR";

const isWeekend = (date: Date): boolean => date.getUTCDay() === 0 || date.getUTCDay() === 6;

describe("the production calendar", () => {
  // the totals of the published calendars of the five-day week; 2027 has one working Saturday, 20 February
  test.each([
    ["2026", 247, 0],
    ["2027", 247, 1],
  ])("%s adds up to its working days", (year, working, workingSaturdays) => {
    const off = PRODUCTION_CALENDAR[year] ?? [];
    let weekdays = 0;
    for (
      let day = new Date(`${year}-01-01T00:00:00Z`);
      day.getUTCFullYear() === Number(year);
      day.setUTCDate(day.getUTCDate() + 1)
    )
      if (!isWeekend(day)) weekdays += 1;
    expect(off.some((date) => isWeekend(new Date(`${year}-${date}T00:00:00Z`)))).toBe(false);
    expect(new Set(off).size).toBe(off.length);
    expect(weekdays - off.length + workingSaturdays).toBe(working);
  });
});

describe("a schedule on weekdays", () => {
  const repeat = {
    rrule: WEEKDAYS,
    localStart: "2026-11-02T09:00",
    timeZone: "Europe/Moscow",
    skipHolidays: true,
  };

  test("is the rule of Monday to Friday and no other", () => {
    expect(isWeekdaysRule("FREQ=WEEKLY;BYDAY=FR,MO,TU,WE,TH")).toBe(true);
    expect(isWeekdaysRule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH")).toBe(false);
    expect(isWeekdaysRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR")).toBe(false);
    expect(isWeekdaysRule("FREQ=DAILY")).toBe(false);
  });

  test("leaves out a holiday, unless switched off", () => {
    const tuesday = new Date("2026-11-03T06:00:00Z");
    expect(nextRun(repeat, tuesday)?.toISOString()).toBe("2026-11-05T06:00:00.000Z");
    expect(nextRun({ ...repeat, skipHolidays: false }, tuesday)?.toISOString()).toBe(
      "2026-11-04T06:00:00.000Z",
    );
  });

  test("crosses the new year holidays", () => {
    expect(nextRun(repeat, new Date("2026-12-30T06:00:00Z"))?.toISOString()).toBe(
      "2027-01-11T06:00:00.000Z",
    );
  });

  test("other rules keep their holidays", () => {
    const daily = { ...repeat, rrule: "FREQ=DAILY" };
    expect(nextRun(daily, new Date("2026-11-03T06:00:00Z"))?.toISOString()).toBe(
      "2026-11-04T06:00:00.000Z",
    );
  });
});
