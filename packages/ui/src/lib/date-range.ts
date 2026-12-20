/** Dates as `YYYY-MM-DD`, an empty string for an open side */
export interface DateRange {
  from: string;
  to: string;
}

/** The side just typed wins: a range never ends before it starts */
export function moveRange(range: DateRange, side: keyof DateRange, value: string): DateRange {
  const next = { ...range, [side]: value };
  if (next.from === "" || next.to === "" || next.from <= next.to) return next;
  return { from: value, to: value };
}
