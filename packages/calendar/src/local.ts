/** Wall-clock arithmetic on `YYYY-MM-DDTHH:mm` strings: no zone, so a day is always 24 hours here */

const MINUTE = 60_000;

const toMs = (local: string): number => Date.parse(`${local.slice(0, 16)}:00Z`);

const format = (ms: number): string => new Date(ms).toISOString().slice(0, 16);

export const addMinutes = (local: string, minutes: number): string =>
  format(toMs(local) + minutes * MINUTE);

export const addDays = (local: string, days: number): string => addMinutes(local, days * 1440);

/** Minutes from `from` to `to` on the wall clock */
export const diffMinutes = (from: string, to: string): number =>
  Math.round((toMs(to) - toMs(from)) / MINUTE);

export const dateOf = (local: string): string => local.slice(0, 10);

export const timeOf = (local: string): string => local.slice(11, 16);

/** The RRULE spelling of a wall-clock moment, `20261231T180000` */
export const compact = (local: string): string =>
  `${local.slice(0, 4)}${local.slice(5, 7)}${local.slice(8, 10)}T${local.slice(11, 13)}${local.slice(14, 16)}00`;
