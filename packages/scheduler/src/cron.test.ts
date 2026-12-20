import { describe, expect, test } from "bun:test";
import { firstCronLocal, parseCron } from "./cron.ts";
import { parseRule } from "@mosaic/sdk";

describe("parseCron", () => {
  test("a daily, a weekly and a monthly rule become rules the scheduler counts", () => {
    expect(parseCron("30 8 * * *")).toMatchObject({ time: "08:30", rrule: "FREQ=DAILY" });
    expect(parseCron("0 9 * * 1,7")).toMatchObject({
      time: "09:00",
      rrule: "FREQ=WEEKLY;BYDAY=SU,MO",
      weekdays: [0, 1],
    });
    expect(parseCron("15 21 5 * *")).toMatchObject({ rrule: "FREQ=MONTHLY", dayOfMonth: 5 });
    for (const cron of ["30 8 * * *", "0 9 * * 1,7", "15 21 5 * *"]) {
      expect(() => parseRule(parseCron(cron).rrule)).not.toThrow();
    }
  });

  test("steps, ranges, months and a day of month with a weekday are refused", () => {
    for (const cron of [
      "*/5 * * * *",
      "0 9 * * 1-5",
      "0 9 1 6 *",
      "0 9 1 * 1",
      "0 9 * *",
      "61 9 * * *",
    ]) {
      expect(() => parseCron(cron)).toThrow();
    }
  });
});

describe("firstCronLocal", () => {
  // 2026-12-03 is a Thursday; Moscow is UTC+3, so 10:00 UTC is 13:00 there
  const now = new Date("2026-12-03T10:00:00Z");

  test("today when the time is still ahead, tomorrow when it has passed", () => {
    expect(firstCronLocal(parseCron("30 14 * * *"), "Europe/Moscow", now)).toBe("2026-12-03T14:30");
    expect(firstCronLocal(parseCron("30 8 * * *"), "Europe/Moscow", now)).toBe("2026-12-04T08:30");
  });

  test("the next matching weekday or day of the month", () => {
    expect(firstCronLocal(parseCron("0 9 * * 1"), "Europe/Moscow", now)).toBe("2026-12-07T09:00");
    expect(firstCronLocal(parseCron("0 9 2 * *"), "Europe/Moscow", now)).toBe("2027-01-02T09:00");
  });
});
