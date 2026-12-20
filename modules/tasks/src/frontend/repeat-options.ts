import type { Strings } from "./strings.ts";
import type { TaskCard } from "./tasks-api.ts";

export const NO_REPEAT = "none";

const REPEATS = [
  ["FREQ=DAILY", "repeatDaily"],
  ["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "repeatWeekdays"],
  ["FREQ=WEEKLY", "repeatWeekly"],
  ["FREQ=WEEKLY;INTERVAL=2", "repeatBiweekly"],
  ["FREQ=MONTHLY", "repeatMonthly"],
  ["FREQ=YEARLY", "repeatYearly"],
] as const;

/** The usual rules by name, plus the task's own one when it is something rarer */
export function repeatOptions(
  task: TaskCard | undefined,
  t: Strings,
): Array<{ value: string; label: string }> {
  const options = [
    { value: NO_REPEAT, label: t.repeatNone },
    ...REPEATS.map(([value, key]) => ({ value: String(value), label: t[key] })),
  ];
  const own = task?.repeat;
  if (own && !options.some((option) => option.value === own))
    options.push({ value: own, label: task.repeatText ?? own });
  return options;
}
