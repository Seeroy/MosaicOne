export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export type Frequency = "daily" | "everyTwoDays" | "weekdays" | "weekly" | "custom";

const WORKDAYS: readonly Weekday[] = ["MO", "TU", "WE", "TH", "FR"];

export interface SchedulePreset {
  frequency: Frequency;
  days: readonly Weekday[];
}

const isWeekday = (value: string): value is Weekday => WEEKDAYS.some((day) => day === value);

/** Other rules are kept as is and shown read-only */
export function presetOf(rrule: string): SchedulePreset {
  if (rrule === "FREQ=DAILY") return { frequency: "daily", days: [] };
  if (rrule === "FREQ=DAILY;INTERVAL=2") return { frequency: "everyTwoDays", days: [] };
  const match = /^FREQ=WEEKLY;BYDAY=([A-Z,]+)$/.exec(rrule);
  const days = (match?.[1] ?? "").split(",").filter(isWeekday);
  if (match && days.length > 0 && days.length === (match[1] ?? "").split(",").length) {
    const sorted = WEEKDAYS.filter((day) => days.includes(day));
    const isWork =
      sorted.length === WORKDAYS.length && sorted.every((day, i) => day === WORKDAYS[i]);
    return { frequency: isWork ? "weekdays" : "weekly", days: sorted };
  }
  return { frequency: "custom", days: [] };
}

export function ruleOf(preset: SchedulePreset, original: string): string {
  switch (preset.frequency) {
    case "daily":
      return "FREQ=DAILY";
    case "everyTwoDays":
      return "FREQ=DAILY;INTERVAL=2";
    case "weekdays":
      return `FREQ=WEEKLY;BYDAY=${WORKDAYS.join(",")}`;
    case "weekly":
      return `FREQ=WEEKLY;BYDAY=${preset.days.join(",")}`;
    case "custom":
      return original;
    default:
      return preset.frequency satisfies never;
  }
}
