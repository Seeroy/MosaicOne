import type { Reminder } from "./reminders-api.ts";

export type Tab = "upcoming" | "past" | "modules";

const byNext = (a: Reminder, b: Reminder): number => (a.fireAt ?? "").localeCompare(b.fireAt ?? "");
const byLast = (a: Reminder, b: Reminder): number =>
  (b.lastFiredAt ?? "").localeCompare(a.lastFiredAt ?? "");

/** The own list holds what the owner asked for; what modules made has a tab of its own */
export function shownIn(tab: Tab, reminders: readonly Reminder[]): Reminder[] {
  const kept = reminders.filter((reminder) => reminder.automatic === (tab === "modules"));
  const coming = kept.filter((reminder) => !reminder.past).toSorted(byNext);
  const fired = kept.filter((reminder) => reminder.past).toSorted(byLast);
  switch (tab) {
    case "upcoming":
      return coming;
    case "past":
      return fired;
    case "modules":
      // what has fired and waits for an answer comes before what is only ahead
      return [
        ...fired.filter((reminder) => !reminder.done),
        ...coming,
        ...fired.filter((reminder) => reminder.done),
      ];
    default:
      return tab satisfies never;
  }
}
