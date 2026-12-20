import { isTimeZone, parseRule, zonedToUtc } from "@mosaic/scheduler";
import type { IcsItem } from "@mosaic/sdk";
import { addDays, compact, dateOf } from "./local.ts";

const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const MAX_OCTETS = 75;

const escapeText = (value: string): string =>
  value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replaceAll(/\r\n|\r|\n/g, "\\n");

/** RFC 5545 3.1: lines over 75 octets are folded */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const octets = encoder.encode(char).length;
    if (size + octets > MAX_OCTETS) {
      parts.push(current);
      current = " ";
      size = 1;
    }
    current += char;
    size += octets;
  }
  parts.push(current);
  return parts.join("\r\n");
}

const utcStamp = (instant: Date): string =>
  `${instant.toISOString().slice(0, 19).replaceAll(/[-:]/g, "")}Z`;

const dateStamp = (day: string): string => dateOf(day).replaceAll("-", "");

const isDay = (moment: string): boolean => moment.length === 10;

/** a series keeps its wall clock and zone so it survives clock changes, a single moment goes in UTC */
function at(name: string, moment: string, timeZone: string, series: boolean): string {
  if (isDay(moment)) return `${name};VALUE=DATE:${dateStamp(moment)}`;
  if (!series || timeZone === "UTC") return `${name}:${utcStamp(zonedToUtc(moment, timeZone))}`;
  return `${name};TZID=${timeZone}:${compact(moment)}`;
}

function ruleOf(rrule: string, allDay: boolean, timeZone: string): string {
  const rule = parseRule(rrule);
  const parts = [`FREQ=${rule.freq}`];
  if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.byDay.length > 0)
    parts.push(`BYDAY=${rule.byDay.map((day) => WEEKDAYS[day]).join(",")}`);
  if (rule.count !== null) parts.push(`COUNT=${rule.count}`);
  if (rule.until !== null) {
    parts.push(
      `UNTIL=${allDay ? dateStamp(rule.until) : utcStamp(zonedToUtc(rule.until, timeZone))}`,
    );
  }
  return `RRULE:${parts.join(";")}`;
}

function alarms(item: IcsItem, anchor: "START" | "END"): string[] {
  return (item.reminders ?? []).flatMap((minutes) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(item.title)}`,
    `TRIGGER;RELATED=${anchor}:${minutes < 0 ? "" : "-"}PT${Math.abs(minutes)}M`,
    "END:VALARM",
  ]);
}

function component(item: IcsItem, stamp: string): string[] {
  if (!isTimeZone(item.timeZone)) throw new Error(`Unknown time zone ${item.timeZone}`);
  const head = [`UID:${escapeText(item.uid)}`, `DTSTAMP:${stamp}`];
  const text = [
    `SUMMARY:${escapeText(item.title)}`,
    ...(item.notes ? [`DESCRIPTION:${escapeText(item.notes)}`] : []),
  ];
  switch (item.type) {
    case "event": {
      const series = item.rrule !== undefined || item.recurrenceId !== undefined;
      const allDay = isDay(item.start);
      // the end of a whole day is exclusive in iCalendar and inclusive in the hub
      const end = allDay ? dateOf(addDays(`${item.end}T00:00`, 1)) : item.end;
      return [
        "BEGIN:VEVENT",
        ...head,
        ...(item.recurrenceId ? [at("RECURRENCE-ID", item.recurrenceId, item.timeZone, true)] : []),
        at("DTSTART", item.start, item.timeZone, series),
        at("DTEND", end, item.timeZone, series),
        ...(item.rrule ? [ruleOf(item.rrule, allDay, item.timeZone)] : []),
        ...(item.except ?? []).map((moment) => at("EXDATE", moment, item.timeZone, true)),
        ...text,
        ...(item.location ? [`LOCATION:${escapeText(item.location)}`] : []),
        ...(item.busy === false ? ["TRANSP:TRANSPARENT"] : []),
        ...alarms(item, "START"),
        "END:VEVENT",
      ];
    }
    case "todo":
      return [
        "BEGIN:VTODO",
        ...head,
        ...(item.due ? [at("DUE", item.due, item.timeZone, false)] : []),
        ...text,
        ...(item.priority ? [`PRIORITY:${item.priority}`] : []),
        ...(item.completedAt
          ? ["STATUS:COMPLETED", `COMPLETED:${utcStamp(new Date(item.completedAt))}`]
          : ["STATUS:NEEDS-ACTION"]),
        // an alarm of a to-do counts from its due moment, so without one there is nothing to count from
        ...(item.due ? alarms(item, "END") : []),
        "END:VTODO",
      ];
    default:
      return item satisfies never;
  }
}

/** no VTIMEZONE blocks: Apple, Google and Thunderbird accept a bare IANA name */
export function buildIcs(items: readonly IcsItem[], options: { name: string; now?: Date }): string {
  const stamp = utcStamp(options.now ?? new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MosaicOne//Hub//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeText(options.name)}`,
    ...items.flatMap((item) => component(item, stamp)),
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}
