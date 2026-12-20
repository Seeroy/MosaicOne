const DAY_MS = 24 * 60 * 60 * 1000;

const SPANS = { day: 1, week: 7, month: 30 } as const;
export type PeriodSpan = keyof typeof SPANS;

/** A span keeps its start instant, a new one on every render would never settle */
export type PeriodChoice =
  | { kind: "any" }
  | { kind: PeriodSpan; since: Date }
  | { kind: "custom"; from: string; to: string };

export const ANY_PERIOD: PeriodChoice = { kind: "any" };

export const spanFrom = (span: PeriodSpan, now: Date): PeriodChoice => ({
  kind: span,
  since: new Date(now.getTime() - SPANS[span] * DAY_MS),
});

// a date input value is read as local time
const instant = (day: string, time: string): Date | null => {
  if (day === "") return null;
  const value = new Date(`${day}T${time}`);
  return Number.isNaN(value.getTime()) ? null : value;
};

/** Both days of a custom period are included */
export function periodBounds(choice: PeriodChoice): { from?: Date; to?: Date } {
  switch (choice.kind) {
    case "any":
      return {};
    case "day":
    case "week":
    case "month":
      return { from: choice.since };
    case "custom": {
      const from = instant(choice.from, "00:00:00.000");
      const to = instant(choice.to, "23:59:59.999");
      return { ...(from && { from }), ...(to && { to }) };
    }
    default:
      return choice satisfies never;
  }
}
