import { addDays, zonedToUtc } from "@mosaic/sdk";

const pad = (value: number): string => String(value).padStart(2, "0");
export const clockOf = (minute: number): string =>
  minute >= 1440 ? "23:59" : `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
export const minuteOf = (clock: string): number =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

export const instantOf = (date: string, clock: string, timeZone: string): Date =>
  zonedToUtc(`${date}T${clock}`, timeZone);

/** `[from, to)` of the owner's calendar day */
export const dayBounds = (date: string, timeZone: string): [Date, Date] => [
  instantOf(date, "00:00", timeZone),
  instantOf(addDays(date, 1), "00:00", timeZone),
];
