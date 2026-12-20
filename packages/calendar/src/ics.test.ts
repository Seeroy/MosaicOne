import { describe, expect, test } from "bun:test";
import { buildIcs } from "./ics.ts";

const now = new Date("2026-12-03T00:00:00Z");
const lines = (ics: string): string[] => ics.replaceAll("\r\n ", "").split("\r\n");

describe("iCalendar files", () => {
  test("a single event is written in UTC, its text escaped", () => {
    const ics = buildIcs(
      [
        {
          type: "event",
          uid: "e1",
          title: "Lunch; Acme, office",
          notes: "first\nsecond \\ third",
          location: "Hall 2",
          start: "2026-12-04T13:00",
          end: "2026-12-04T14:00",
          timeZone: "Europe/Moscow",
          busy: false,
          reminders: [10, -60],
        },
      ],
      { name: "Personal", now },
    );
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(lines(ics)).toEqual(
      expect.arrayContaining([
        "DTSTAMP:20261203T000000Z",
        "DTSTART:20261204T100000Z",
        "DTEND:20261204T110000Z",
        "SUMMARY:Lunch\\; Acme\\, office",
        "DESCRIPTION:first\\nsecond \\\\ third",
        "TRANSP:TRANSPARENT",
        "TRIGGER;RELATED=START:-PT10M",
        "TRIGGER;RELATED=START:PT60M",
      ]),
    );
  });

  test("a series keeps its wall clock, with exceptions named the way the rule names them", () => {
    const series = {
      type: "event" as const,
      uid: "s1",
      title: "Stand-up",
      timeZone: "Europe/Berlin",
    };
    const text = lines(
      buildIcs(
        [
          {
            ...series,
            start: "2026-12-07T10:00",
            end: "2026-12-07T10:15",
            rrule: "FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T235900",
            except: ["2026-12-09T10:00"],
          },
          {
            ...series,
            start: "2026-12-14T11:00",
            end: "2026-12-14T11:15",
            recurrenceId: "2026-12-14T10:00",
          },
        ],
        { name: "Work", now },
      ),
    );
    expect(text).toEqual(
      expect.arrayContaining([
        "DTSTART;TZID=Europe/Berlin:20261207T100000",
        "RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20261231T225900Z",
        "EXDATE;TZID=Europe/Berlin:20261209T100000",
        "RECURRENCE-ID;TZID=Europe/Berlin:20261214T100000",
        "DTSTART;TZID=Europe/Berlin:20261214T110000",
      ]),
    );
  });

  test("whole days end exclusively, to-dos carry their state", () => {
    const text = lines(
      buildIcs(
        [
          {
            type: "event",
            uid: "d1",
            title: "Trip",
            start: "2026-12-30",
            end: "2026-12-31",
            timeZone: "UTC",
          },
          { type: "todo", uid: "t1", title: "Pay rent", due: "2026-12-05", timeZone: "UTC" },
          {
            type: "todo",
            uid: "t2",
            title: "Call",
            timeZone: "UTC",
            completedAt: "2026-12-01T09:30:00.000Z",
            priority: 1,
          },
        ],
        { name: "Home", now },
      ),
    );
    expect(text).toEqual(
      expect.arrayContaining([
        "DTSTART;VALUE=DATE:20261230",
        "DTEND;VALUE=DATE:20270101",
        "DUE;VALUE=DATE:20261205",
        "STATUS:NEEDS-ACTION",
        "COMPLETED:20261201T093000Z",
        "PRIORITY:1",
      ]),
    );
  });

  test("long lines are folded to 75 octets without cutting a character", () => {
    const title = "Очень длинное название встречи ".repeat(6).trim();
    const ics = buildIcs(
      [
        {
          type: "event",
          uid: "l1",
          title,
          start: "2026-12-04T13:00",
          end: "2026-12-04T14:00",
          timeZone: "UTC",
        },
      ],
      { name: "Personal", now },
    );
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(lines(ics)).toContain(`SUMMARY:${title}`);
  });
});
