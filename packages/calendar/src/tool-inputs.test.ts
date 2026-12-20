import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { defaultReminders } from "./reminders.ts";
import { CalendarSettingsSchema } from "./schemas.ts";
import { CreateInput, toFields, toPatch, toWallClock, UpdateInput } from "./tool-inputs.ts";

const Z = "Europe/Moscow";
const defaults = { timeZone: Z, minutes: 60, reminders: [10] };

describe("toWallClock", () => {
  test("seconds and an offset come off, another zone is converted", () => {
    expect(toWallClock("2027-01-05T12:00", Z)).toBe("2027-01-05T12:00");
    expect(toWallClock("2027-01-05T12:00:00", Z)).toBe("2027-01-05T12:00");
    expect(toWallClock("2027-01-05T12:00:00+03:00", Z)).toBe("2027-01-05T12:00");
    expect(toWallClock("2027-01-05T12:00+05:00", Z)).toBe("2027-01-05T10:00");
  });

  test("what it cannot be sure of stays for the schema to refuse", () => {
    for (const value of ["2027-01-05", "2027-01-05T12:00:00Z", "2027-13-05T12:00+03:00", "noon"])
      expect(toWallClock(value, Z)).toBe(value);
    const input = CreateInput.parse({ title: "Dentist", start: "2027-01-05T12:00:00Z" });
    expect(() => toFields(input, defaults)).toThrow();
  });

  test("rejects invalid dates and times before applying an offset or stripping seconds", () => {
    for (const start of [
      "2027-02-31T12:00+03:00",
      "2027-01-05T24:00+03:00",
      "2027-01-05T12:00:99",
    ]) {
      expect(toWallClock(start, Z)).toBe(start);
      const input = CreateInput.parse({ title: "Dentist", start });
      expect(() => toFields(input, defaults)).toThrow(z.ZodError);
    }
  });
});

test("an update uses the event's zone and validates both dates", () => {
  const event = { allDay: false, timeZone: Z };
  const input = UpdateInput.parse({
    eventId: crypto.randomUUID(),
    start: "2027-01-05T12:00+05:00",
    end: "2027-01-05T13:00+05:00",
  });
  expect(toPatch(input, event)).toMatchObject({
    start: "2027-01-05T10:00",
    end: "2027-01-05T11:00",
  });
  expect(() => toPatch({ ...input, end: "2027-02-31T12:00+05:00" }, event)).toThrow(z.ZodError);
});

const remindersOf = (reminders?: number[]): number[] => {
  const start = "2027-01-05T12:00";
  const input = CreateInput.parse({ title: "Dentist", start, ...(reminders && { reminders }) });
  return toFields(input, defaults).reminders;
};

describe("reminders of a new event", () => {
  test("the usual one unless the call names its own or none", () => {
    expect(remindersOf()).toEqual([10]);
    expect(remindersOf([60])).toEqual([60]);
    expect(remindersOf([])).toEqual([]);
  });

  test("the model is not made to send them", () => {
    expect(z.toJSONSchema(CreateInput).required).not.toContain("reminders");
  });

  test("the usual one follows the settings", () => {
    const settings = CalendarSettingsSchema.parse({});
    expect(defaultReminders(settings, false)).toEqual([10]);
    expect(defaultReminders(settings, true)).toEqual([-540]);
    expect(defaultReminders({ ...settings, defaultReminderMinutes: null }, true)).toEqual([]);
  });
});
